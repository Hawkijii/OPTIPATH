using System.Net;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using OptiPath.Api.Data;
using OptiPath.Api.Domain;
using OptiPath.Api.Services;

namespace OptiPath.Api.Endpoints;

public static class AuthEndpoints
{
    private static readonly TimeSpan CodeLifetime = TimeSpan.FromMinutes(10);
    private static readonly TimeSpan ResendCooldown = TimeSpan.FromSeconds(60);
    private const int MaxCodeAttempts = 5;

    public static RouteGroupBuilder MapAuthEndpoints(this RouteGroupBuilder api)
    {
        var auth = api.MapGroup("/auth").WithTags("Authentication");

        auth.MapPost("/register", async (RegisterRequest request, AppDbContext db, ResendEmailService emailSender,
            IHostEnvironment environment, ILoggerFactory loggerFactory, CancellationToken ct) =>
        {
            var email = NormalizeEmail(request.Email);
            var password = request.Password ?? "";
            var fullName = (request.FullName ?? "").Trim();
            if (!IsValidEmail(email))
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["email"] = ["Enter a valid email address (maximum 255 characters)."] });
            if (!IsValidPassword(password))
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["password"] = ["Use a password with at least 8 characters and no more than 72 UTF-8 bytes."] });
            if (fullName.Length is < 2 or > 120)
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["fullName"] = ["Enter your name (2–120 characters)."] });
            if (!request.AcceptedTerms)
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["acceptedTerms"] = ["You must accept the privacy notice and terms to create an account."] });
            if (request.Age is < 13 or > 120 || request.HeightCm <= 0 || request.WeightKg <= 0)
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["profile"] = ["Check age, height, and weight values."] });
            if (request.Sex is not ("Male" or "Female" or "Other"))
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["sex"] = ["Select a valid sex value."] });
            if (!emailSender.IsConfigured && !environment.IsDevelopment())
                return Results.Problem("Email verification is temporarily unavailable. Please try again later.", statusCode: StatusCodes.Status503ServiceUnavailable);
            if (await db.UserAccounts.AnyAsync(x => x.Email == email, ct))
                return Results.Conflict(new { code = "EMAIL_EXISTS", message = "An account with this email already exists. Sign in or request a new verification code." });

            var goalId = await ApiSupport.ResolveGoalIdAsync(db, request.GoalType, ct);
            var now = DateTime.UtcNow;
            var verificationCode = GenerateSixDigitCode();
            await using var registrationTransaction = await db.Database.BeginTransactionAsync(ct);
            var account = new UserAccount
            {
                Email = email,
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(password, 12),
                AuthProvider = "Email",
                TermsAccepted = true,
                EmailVerified = false,
                CreatedAt = now
            };
            db.UserAccounts.Add(account);
            await db.SaveChangesAsync(ct);

            var profile = new UserProfile
            {
                UserId = account.UserId, GoalId = goalId, FullName = fullName, Age = request.Age,
                Sex = request.Sex, HeightCm = request.HeightCm,
                ActivityLevel = string.IsNullOrWhiteSpace(request.ActivityLevel) ? "Moderate" : request.ActivityLevel.Trim(),
                AllergiesRestrictions = request.Allergies?.Trim()
            };
            ApiSupport.UpdateDerivedMetrics(profile, request.WeightKg);
            db.UserProfiles.Add(profile);

            var calculatedCalories = profile.TdeeKcal;
            if (calculatedCalories.HasValue && profile.GoalId > 0)
            {
                calculatedCalories = (await db.Goals.SingleAsync(x => x.GoalId == profile.GoalId, ct)).GoalName switch
                {
                    "Weight Loss" => Math.Max(1200, calculatedCalories.Value - 500),
                    "Muscle Gain" => calculatedCalories.Value + 250,
                    _ => calculatedCalories.Value
                };
            }
            var calorieTarget = request.DailyCalorieTarget is > 0 ? request.DailyCalorieTarget.Value : calculatedCalories ?? 0;
            var proteinTarget = request.ProteinTargetGrams is > 0 ? request.ProteinTargetGrams.Value : calorieTarget > 0 ? (int)Math.Round(calorieTarget * 0.25m / 4m) : 0;
            var carbsTarget = request.CarbohydrateTargetGrams is > 0 ? request.CarbohydrateTargetGrams.Value : calorieTarget > 0 ? (int)Math.Round(calorieTarget * 0.45m / 4m) : 0;
            var fatTarget = request.FatTargetGrams is > 0 ? request.FatTargetGrams.Value : calorieTarget > 0 ? (int)Math.Round(calorieTarget * 0.30m / 9m) : 0;
            if (calorieTarget > 10000 || proteinTarget > 1000 || carbsTarget > 2000 || fatTarget > 1000)
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["nutritionTargets"] = ["The calculated nutrition target is outside the supported range."] });

            db.NutritionTargets.Add(new NutritionTarget { UserId = account.UserId, DailyCalorieTargetKcal = calorieTarget, ProteinTargetG = proteinTarget, CarbsTargetG = carbsTarget, FatTargetG = fatTarget });
            db.UserSettings.Add(new UserSettings { UserId = account.UserId });
            db.UserStreaks.Add(new UserStreak { UserId = account.UserId });
            db.WeightLogs.Add(new WeightLog { UserId = account.UserId, LogDate = DateOnly.FromDateTime(now), WeightKg = request.WeightKg });
            db.EmailVerificationCodes.Add(new EmailVerificationCode
            {
                UserId = account.UserId,
                VerificationCodeHash = ApiSupport.HashVerificationCode(verificationCode),
                ExpiresAt = now.Add(CodeLifetime),
                Attempts = 0,
                CreatedAt = now
            });
            await db.SaveChangesAsync(ct);
            await ApiSupport.ReplaceDietPreferencesAsync(db, profile.ProfileId, request.DietPreferences, ct);
            await db.SaveChangesAsync(ct);
            await registrationTransaction.CommitAsync(ct);

            var emailSent = await SendOrLogCodeAsync(emailSender, environment, loggerFactory.CreateLogger("OptiPath.EmailVerification"),
                account.Email, verificationCode, isVerification: true, ct);

            var deliveryStatus = emailSent
                ? (emailSender.IsConfigured ? "sent" : "development-console")
                : "pending";
            var message = deliveryStatus switch
            {
                "sent" => "Your account was created. Enter the 6-digit code sent to your email to verify your address.",
                "development-console" => "Your account was created. Email delivery is not configured in Development; use the code printed in the API terminal.",
                _ => "Your account was created, but the verification email could not be sent. Check the email settings, then request another code."
            };

            return Results.Accepted("/api/auth/email-verification/verify-code", new
            {
                message,
                deliveryStatus,
                email = account.Email,
                expiresInSeconds = (int)CodeLifetime.TotalSeconds
            });
        }).AllowAnonymous().RequireRateLimiting("SensitiveAuth");

        auth.MapPost("/email-verification/resend", async (EmailAddressRequest request, AppDbContext db,
            ResendEmailService emailSender, IHostEnvironment environment, ILoggerFactory loggerFactory, CancellationToken ct) =>
        {
            var email = NormalizeEmail(request.Email);
            if (!IsValidEmail(email))
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["email"] = ["Enter a valid email address."] });
            if (!emailSender.IsConfigured && !environment.IsDevelopment())
                return Results.Problem("Email delivery is temporarily unavailable. Please try again later.", statusCode: StatusCodes.Status503ServiceUnavailable);

            var genericMessage = "If an unverified account matches this email, a new verification code will be sent.";
            var account = await db.UserAccounts.SingleOrDefaultAsync(x => x.Email == email && x.IsActive && !x.EmailVerified, ct);
            if (account is null) return Results.Ok(new { message = genericMessage });

            var now = DateTime.UtcNow;
            var latest = await db.EmailVerificationCodes.Where(x => x.UserId == account.UserId)
                .OrderByDescending(x => x.CreatedAt).FirstOrDefaultAsync(ct);
            if (latest is not null && latest.CreatedAt > now.Subtract(ResendCooldown))
            {
                var remaining = Math.Max(1, (int)Math.Ceiling((latest.CreatedAt + ResendCooldown - now).TotalSeconds));
                return Results.Ok(new { message = genericMessage, retryAfterSeconds = remaining });
            }

            var activeCodes = await db.EmailVerificationCodes.Where(x => x.UserId == account.UserId && !x.IsUsed).ToListAsync(ct);
            foreach (var previous in activeCodes) previous.IsUsed = true;
            var code = GenerateSixDigitCode();
            db.EmailVerificationCodes.Add(new EmailVerificationCode
            {
                UserId = account.UserId,
                VerificationCodeHash = ApiSupport.HashVerificationCode(code),
                ExpiresAt = now.Add(CodeLifetime),
                Attempts = 0,
                CreatedAt = now
            });
            await db.SaveChangesAsync(ct);
            var emailSent = await SendOrLogCodeAsync(emailSender, environment,
                loggerFactory.CreateLogger("OptiPath.EmailVerification"), account.Email, code,
                isVerification: true, ct);

            // Do not tell the UI that a message was sent when Resend rejected it.
            // The code remains stored; the user can request a fresh one after the cooldown.
            if (!emailSent && emailSender.IsConfigured)
            {
                return Results.Problem(
                    title: "Verification email could not be sent",
                    detail: "The email provider rejected the send request. Check the OptiPath API terminal for the provider error, then retry after the resend cooldown.",
                    statusCode: StatusCodes.Status502BadGateway);
            }

            return Results.Ok(new
            {
                message = genericMessage,
                deliveryStatus = emailSender.IsConfigured ? "sent" : "development-console",
                expiresInSeconds = (int)CodeLifetime.TotalSeconds
            });
        }).AllowAnonymous().RequireRateLimiting("SensitiveAuth");

        auth.MapPost("/email-verification/verify-code", async (VerifyEmailCodeRequest request, AppDbContext db, CancellationToken ct) =>
        {
            var email = NormalizeEmail(request.Email);
            var code = (request.Code ?? "").Trim();
            if (!IsValidEmail(email)) return Results.ValidationProblem(new Dictionary<string, string[]> { ["email"] = ["Enter a valid email address."] });
            if (!IsSixDigitCode(code)) return Results.ValidationProblem(new Dictionary<string, string[]> { ["code"] = ["Enter the 6-digit verification code."] });

            var account = await db.UserAccounts.SingleOrDefaultAsync(x => x.Email == email && x.IsActive, ct);
            if (account is null) return InvalidCodeResult();
            if (account.EmailVerified) return Results.Ok(new { message = "Your email is already verified." });

            var now = DateTime.UtcNow;
            var verification = await db.EmailVerificationCodes
                .Where(x => x.UserId == account.UserId && !x.IsUsed && x.ExpiresAt > now)
                .OrderByDescending(x => x.CreatedAt).FirstOrDefaultAsync(ct);
            if (verification is null || verification.Attempts >= MaxCodeAttempts) return InvalidCodeResult();

            if (!ApiSupport.VerifyVerificationCode(verification.VerificationCodeHash, code))
            {
                verification.Attempts++;
                if (verification.Attempts >= MaxCodeAttempts) verification.IsUsed = true;
                await db.SaveChangesAsync(ct);
                return InvalidCodeResult();
            }

            verification.IsUsed = true;
            account.EmailVerified = true;
            account.UpdatedAt = now;
            await db.SaveChangesAsync(ct);
            return Results.Ok(new { message = "Email verified successfully." });
        }).AllowAnonymous().RequireRateLimiting("SensitiveAuth");

        auth.MapPost("/email-change/request", async (EmailAddressRequest request, ClaimsPrincipal principal, AppDbContext db,
            ResendEmailService emailSender, IHostEnvironment environment, ILoggerFactory loggerFactory, CancellationToken ct) =>
        {
            var userId = principal.UserId();
            var account = await db.UserAccounts.SingleOrDefaultAsync(x => x.UserId == userId && x.IsActive, ct);
            if (account is null) return Results.NotFound();
            if (!account.EmailVerified) return Results.Forbid();

            var email = NormalizeEmail(request.Email);
            if (!IsValidEmail(email))
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["email"] = ["Enter a valid email address (maximum 255 characters)."] });
            if (string.Equals(email, account.Email, StringComparison.OrdinalIgnoreCase))
                return Results.Ok(new { email = account.Email, unchanged = true, message = "This is already your current email address." });
            if (await db.UserAccounts.AnyAsync(x => x.UserId != userId && x.Email == email, ct))
                return Results.Conflict(new { code = "EMAIL_EXISTS", message = "An account with this email already exists." });
            if (!emailSender.IsConfigured && !environment.IsDevelopment())
                return Results.Problem("Email verification is temporarily unavailable. Please try again later.", statusCode: StatusCodes.Status503ServiceUnavailable);

            var now = DateTime.UtcNow;
            var latest = await db.EmailVerificationCodes.Where(x => x.UserId == userId)
                .OrderByDescending(x => x.CreatedAt).FirstOrDefaultAsync(ct);
            if (latest is not null && latest.CreatedAt > now.Subtract(ResendCooldown))
            {
                var remaining = Math.Max(1, (int)Math.Ceiling((latest.CreatedAt + ResendCooldown - now).TotalSeconds));
                return Results.Json(new { message = "Wait before requesting another verification code.", retryAfterSeconds = remaining },
                    statusCode: StatusCodes.Status429TooManyRequests);
            }

            var activeCodes = await db.EmailVerificationCodes.Where(x => x.UserId == userId && !x.IsUsed).ToListAsync(ct);
            foreach (var activeCode in activeCodes) activeCode.IsUsed = true;
            var code = GenerateSixDigitCode();
            db.EmailVerificationCodes.Add(new EmailVerificationCode
            {
                UserId = userId,
                VerificationCodeHash = ApiSupport.HashVerificationCode($"{email}\n{code}"),
                ExpiresAt = now.Add(CodeLifetime),
                Attempts = 0,
                CreatedAt = now
            });
            await db.SaveChangesAsync(ct);

            var emailSent = await SendOrLogCodeAsync(emailSender, environment,
                loggerFactory.CreateLogger("OptiPath.EmailChange"), email, code, isVerification: true, ct);
            return Results.Ok(new
            {
                email,
                message = emailSent
                    ? "A verification code was sent to your new email address."
                    : "The request was saved, but the verification email could not be sent. Check the email settings or try again later.",
                deliveryStatus = emailSent ? (emailSender.IsConfigured ? "sent" : "development-console") : "pending",
                expiresInSeconds = (int)CodeLifetime.TotalSeconds
            });
        }).RequireAuthorization().RequireRateLimiting("SensitiveAuth");

        auth.MapPost("/email-change/verify", async (VerifyEmailCodeRequest request, ClaimsPrincipal principal, AppDbContext db, CancellationToken ct) =>
        {
            var userId = principal.UserId();
            var account = await db.UserAccounts.SingleOrDefaultAsync(x => x.UserId == userId && x.IsActive, ct);
            if (account is null) return Results.NotFound();
            if (!account.EmailVerified) return Results.Forbid();

            var email = NormalizeEmail(request.Email);
            var code = (request.Code ?? "").Trim();
            if (!IsValidEmail(email))
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["email"] = ["Enter a valid email address."] });
            if (!IsSixDigitCode(code))
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["code"] = ["Enter the 6-digit verification code."] });
            if (string.Equals(email, account.Email, StringComparison.OrdinalIgnoreCase))
                return Results.Ok(new { email = account.Email, message = "This is already your current email address." });
            if (await db.UserAccounts.AnyAsync(x => x.UserId != userId && x.Email == email, ct))
                return Results.Conflict(new { code = "EMAIL_EXISTS", message = "An account with this email already exists." });

            var now = DateTime.UtcNow;
            var verification = await db.EmailVerificationCodes
                .Where(x => x.UserId == userId && !x.IsUsed && x.ExpiresAt > now)
                .OrderByDescending(x => x.CreatedAt).FirstOrDefaultAsync(ct);
            if (verification is null || verification.Attempts >= MaxCodeAttempts) return InvalidCodeResult();
            if (!ApiSupport.VerifyVerificationCode(verification.VerificationCodeHash, $"{email}\n{code}"))
            {
                verification.Attempts++;
                if (verification.Attempts >= MaxCodeAttempts) verification.IsUsed = true;
                await db.SaveChangesAsync(ct);
                return InvalidCodeResult();
            }

            verification.IsUsed = true;
            account.Email = email;
            account.EmailVerified = true;
            account.UpdatedAt = now;
            await db.SaveChangesAsync(ct);
            return Results.Ok(new { email = account.Email, message = "Email updated and verified successfully." });
        }).RequireAuthorization().RequireRateLimiting("SensitiveAuth");

        auth.MapPost("/login", async (LoginRequest request, AppDbContext db, TokenService tokens, CancellationToken ct) =>
        {
            var email = NormalizeEmail(request.Email);
            var password = request.Password ?? "";
            var account = await db.UserAccounts.Include(x => x.Profile).SingleOrDefaultAsync(x => x.Email == email && x.IsActive, ct);
            if (account is null || !BCrypt.Net.BCrypt.Verify(password, account.PasswordHash))
                return Results.Json(new { code = "INVALID_CREDENTIALS", message = "Email or password is incorrect." }, statusCode: StatusCodes.Status401Unauthorized);
            if (!account.EmailVerified)
                return Results.Json(new { code = "EMAIL_NOT_VERIFIED", message = "Please verify your email address before signing in." }, statusCode: StatusCodes.Status403Forbidden);

            var (token, expiresAt) = tokens.Create(account, account.Profile);
            var name = account.Profile?.FullName ?? "";
            var nameParts = name.Split(' ', StringSplitOptions.RemoveEmptyEntries);
            return Results.Ok(new
            {
                token, tokenType = "Bearer", expiration = expiresAt, message = "Login successful.",
                user = new { id = account.UserId, userId = account.UserId, email = account.Email, fullName = name,
                    firstName = nameParts.FirstOrDefault() ?? "", lastName = string.Join(" ", nameParts.Skip(1)) }
            });
        }).AllowAnonymous().RequireRateLimiting("SensitiveAuth");

        auth.MapGet("/me", async (System.Security.Claims.ClaimsPrincipal principal, AppDbContext db, CancellationToken ct) =>
        {
            var id = principal.UserId();
            var account = await db.UserAccounts.AsNoTracking().SingleOrDefaultAsync(x => x.UserId == id && x.IsActive, ct);
            return account is null ? Results.Unauthorized() : Results.Ok(await ApiSupport.ProfileDtoAsync(db, account, ct));
        }).RequireAuthorization();

        auth.MapPost("/logout", async (System.Security.Claims.ClaimsPrincipal principal, AppDbContext db, CancellationToken ct) =>
        {
            var account = await db.UserAccounts.SingleOrDefaultAsync(x => x.UserId == principal.UserId(), ct);
            if (account is not null) { account.TokenVersion++; account.UpdatedAt = DateTime.UtcNow; await db.SaveChangesAsync(ct); }
            return Results.NoContent();
        }).RequireAuthorization();

        auth.MapPost("/password/forgot", async (ForgotPasswordRequest request, AppDbContext db, ResendEmailService emailSender,
            IHostEnvironment environment, ILoggerFactory loggerFactory, CancellationToken ct) =>
        {
            var email = NormalizeEmail(request.Email);
            if (!IsValidEmail(email))
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["email"] = ["Enter a valid email address."] });
            if (!emailSender.IsConfigured && !environment.IsDevelopment())
                return Results.Problem("Password recovery email is temporarily unavailable. Please try again later.", statusCode: StatusCodes.Status503ServiceUnavailable);

            var account = await db.UserAccounts.SingleOrDefaultAsync(x => x.Email == email && x.IsActive, ct);
            if (account is not null)
            {
                var now = DateTime.UtcNow;
                var latest = await db.PasswordResetCodes.Where(x => x.UserId == account.UserId)
                    .OrderByDescending(x => x.CreatedAt).FirstOrDefaultAsync(ct);
                if (latest is null || latest.CreatedAt <= now.Subtract(ResendCooldown))
                {
                    var oldCodes = await db.PasswordResetCodes.Where(x => x.UserId == account.UserId && !x.IsUsed).ToListAsync(ct);
                    foreach (var old in oldCodes) old.IsUsed = true;
                    var code = GenerateSixDigitCode();
                    db.PasswordResetCodes.Add(new PasswordResetCode
                    {
                        UserId = account.UserId, VerificationCodeHash = ApiSupport.HashVerificationCode(code),
                        ExpiresAt = now.Add(CodeLifetime), Attempts = 0, CreatedAt = now
                    });
                    await db.SaveChangesAsync(ct);
                    await SendOrLogCodeAsync(emailSender, environment, loggerFactory.CreateLogger("OptiPath.PasswordReset"),
                        account.Email, code, isVerification: false, ct);
                }
                else
                {
                    var remaining = Math.Max(1, (int)Math.Ceiling((latest.CreatedAt + ResendCooldown - now).TotalSeconds));
                    return Results.Ok(new { message = "If an active account matches that email, a password reset code is available. Check your inbox, or the API terminal during local Development.", retryAfterSeconds = remaining });
                }
            }
            return Results.Ok(new { message = "If an active account matches that email, a password reset code is available. Check your inbox, or the API terminal during local Development.", retryAfterSeconds = (int)ResendCooldown.TotalSeconds });
        }).AllowAnonymous().RequireRateLimiting("SensitiveAuth");

        auth.MapPost("/password/verify-code", async (VerifyResetCodeRequest request, AppDbContext db, CancellationToken ct) =>
        {
            var email = NormalizeEmail(request.Email);
            var code = (request.Code ?? "").Trim();
            if (!IsValidEmail(email)) return Results.ValidationProblem(new Dictionary<string, string[]> { ["email"] = ["Enter a valid email address."] });
            if (!IsSixDigitCode(code)) return Results.ValidationProblem(new Dictionary<string, string[]> { ["code"] = ["Enter the 6-digit code."] });
            var account = await db.UserAccounts.SingleOrDefaultAsync(x => x.Email == email && x.IsActive, ct);
            if (account is null) return InvalidCodeResult();
            var reset = await db.PasswordResetCodes.Where(x => x.UserId == account.UserId && !x.IsUsed && x.ExpiresAt > DateTime.UtcNow && x.VerifiedAt == null)
                .OrderByDescending(x => x.CreatedAt).FirstOrDefaultAsync(ct);
            if (reset is null || reset.Attempts >= MaxCodeAttempts) return InvalidCodeResult();
            if (!ApiSupport.VerifyVerificationCode(reset.VerificationCodeHash, code))
            {
                reset.Attempts++;
                if (reset.Attempts >= MaxCodeAttempts) reset.IsUsed = true;
                await db.SaveChangesAsync(ct);
                return InvalidCodeResult();
            }
            var resetToken = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)).TrimEnd('=').Replace('+', '-').Replace('/', '_');
            reset.ResetTokenHash = ApiSupport.HashSecret(resetToken);
            reset.VerifiedAt = DateTime.UtcNow;
            await db.SaveChangesAsync(ct);
            return Results.Ok(new { resetToken, expiresAt = reset.ExpiresAt });
        }).AllowAnonymous().RequireRateLimiting("SensitiveAuth");

        auth.MapPost("/password/reset", async (ResetPasswordRequest request, AppDbContext db, ResendEmailService emailSender,
            ILoggerFactory loggerFactory, CancellationToken ct) =>
        {
            var password = request.NewPassword ?? "";
            if (!IsValidPassword(password))
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["newPassword"] = ["Use at least 8 characters and no more than 72 UTF-8 bytes."] });
            if (string.IsNullOrWhiteSpace(request.ResetToken)) return Results.BadRequest(new { message = "Verify your email code first." });
            var tokenHash = ApiSupport.HashSecret(request.ResetToken);
            var reset = await db.PasswordResetCodes.SingleOrDefaultAsync(x => x.ResetTokenHash == tokenHash && x.VerifiedAt != null && !x.IsUsed && x.ExpiresAt > DateTime.UtcNow, ct);
            if (reset is null) return Results.BadRequest(new { message = "The reset session is invalid or expired. Request a new code." });
            var account = await db.UserAccounts.SingleOrDefaultAsync(x => x.UserId == reset.UserId && x.IsActive, ct);
            if (account is null) return Results.BadRequest(new { message = "The reset session is invalid or expired. Request a new code." });
            account.PasswordHash = BCrypt.Net.BCrypt.HashPassword(password, 12);
            account.TokenVersion++;
            account.UpdatedAt = DateTime.UtcNow;
            reset.IsUsed = true;
            reset.ResetTokenHash = null;
            await db.SaveChangesAsync(ct);
            if (emailSender.IsConfigured)
            {
                try
                {
                    await emailSender.SendAsync(account.Email, "Your OptiPath password was changed",
                        "<p>Your OptiPath password was just changed.</p><p>If you did not make this change, contact the OptiPath project team and secure your email account.</p>", ct);
                }
                catch (HttpRequestException)
                {
                    loggerFactory.CreateLogger("OptiPath.PasswordReset").LogWarning("Password-change notification could not be delivered for user {UserId}.", account.UserId);
                }
            }
            return Results.Ok(new { message = "Password updated. Sign in with your new password." });
        }).AllowAnonymous().RequireRateLimiting("SensitiveAuth");

        return api;
    }

    private static string NormalizeEmail(string? email) => (email ?? "").Trim().ToLowerInvariant();
    private static bool IsValidEmail(string email) => email.Length <= 255 && Regex.IsMatch(email, @"^[^\s@]+@[^\s@]+\.[^\s@]+$", RegexOptions.CultureInvariant);
    private static bool IsValidPassword(string password) => Encoding.UTF8.GetByteCount(password) is >= 8 and <= 72;
    private static bool IsSixDigitCode(string code) => code.Length == 6 && code.All(char.IsDigit);
    private static string GenerateSixDigitCode() => RandomNumberGenerator.GetInt32(0, 1_000_000).ToString("D6", System.Globalization.CultureInfo.InvariantCulture);

    private static IResult InvalidCodeResult() => Results.BadRequest(new { message = "The code is invalid or expired. Request a new code." });

    private static async Task<bool> SendOrLogCodeAsync(ResendEmailService emailSender, IHostEnvironment environment,
        ILogger logger, string recipient, string code, bool isVerification, CancellationToken ct)
    {
        var subject = isVerification ? "Verify your OptiPath email address" : "Your OptiPath password reset code";
        var heading = isVerification ? "Verify your email" : "Reset your password";
        var intro = isVerification
            ? "Enter this code in OptiPath to confirm that this email address belongs to you."
            : "Enter this code in OptiPath to continue resetting your password.";
        var safeCode = WebUtility.HtmlEncode(code);
        var html = $"<div style=\"font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:28px;color:#20352a\"><h1 style=\"font-size:22px\">{heading}</h1><p>{intro}</p><p style=\"font-size:30px;font-weight:700;letter-spacing:8px;background:#f1f8f3;border-radius:12px;padding:18px;text-align:center;color:#287240\">{safeCode}</p><p>This code expires in 10 minutes. Do not share it with anyone.</p><p style=\"color:#738078;font-size:12px\">If you did not request this, you can ignore this email.</p><p style=\"color:#738078;font-size:12px\">OptiPath</p></div>";

        if (emailSender.IsConfigured)
        {
            try
            {
                await emailSender.SendAsync(recipient, subject, html, ct);
                logger.LogInformation("Email message accepted by delivery provider ({Purpose}).", isVerification ? "verification" : "password reset");
                return true;
            }
            catch (HttpRequestException ex)
            {
                logger.LogError(ex, "Email delivery failed for {Purpose}.", isVerification ? "verification" : "password reset");
                if (environment.IsDevelopment())
                    logger.LogWarning("Development-only fallback {Purpose} code for {Recipient}: {Code}", isVerification ? "email verification" : "password reset", recipient, code);
                return false;
            }
            catch (TaskCanceledException ex) when (!ct.IsCancellationRequested)
            {
                logger.LogError(ex, "Email delivery timed out for {Purpose}.", isVerification ? "verification" : "password reset");
                if (environment.IsDevelopment())
                    logger.LogWarning("Development-only fallback {Purpose} code for {Recipient}: {Code}", isVerification ? "email verification" : "password reset", recipient, code);
                return false;
            }
        }

        if (environment.IsDevelopment())
        {
            logger.LogWarning("Development-only {Purpose} code for {Recipient}: {Code}", isVerification ? "email verification" : "password reset", recipient, code);
            return true;
        }

        return false;
    }
}
