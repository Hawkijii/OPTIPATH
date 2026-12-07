// Minimal seed runner — executes 01-food-catalogue-seed.sql via the same
// connection string the backend uses (from user-secrets).
// Run from the OPTIPATH root:
//   dotnet run --project scripts/RunSeed.csproj

using Microsoft.Data.SqlClient;

var connString = args.Length > 0
    ? (File.Exists(args[0]) ? File.ReadAllText(args[0]).Trim() : args[0])
    : throw new Exception("Pass the connection string or a file containing it as the first argument.");
var sqlFile    = args.Length > 1 ? args[1] : "database/01-food-catalogue-seed.sql";

var sql = File.ReadAllText(sqlFile);

// Split on GO statement boundaries (sqlcmd-style)
var batches = System.Text.RegularExpressions.Regex
    .Split(sql, @"^\s*GO\s*$", System.Text.RegularExpressions.RegexOptions.Multiline |
                                 System.Text.RegularExpressions.RegexOptions.IgnoreCase);

await using var conn = new SqlConnection(connString);
await conn.OpenAsync();
Console.WriteLine($"Connected to: {conn.DataSource} / {conn.Database}");

int executed = 0;
foreach (var batch in batches)
{
    var trimmed = batch.Trim();
    if (string.IsNullOrWhiteSpace(trimmed)) continue;
    // Skip GOTO label lines (not valid T-SQL commands outside sqlcmd)
    if (trimmed.StartsWith("AlreadySeeded:", StringComparison.OrdinalIgnoreCase)) continue;

    await using var cmd = conn.CreateCommand();
    cmd.CommandText  = trimmed;
    cmd.CommandTimeout = 60;
    await cmd.ExecuteNonQueryAsync();
    executed++;
}

// Verify
await using var check = conn.CreateCommand();
check.CommandText = "SELECT data_source, COUNT(*) AS cnt FROM dbo.FOOD GROUP BY data_source ORDER BY cnt DESC";
await using var reader = await check.ExecuteReaderAsync();
Console.WriteLine("\nFOOD table counts:");
while (await reader.ReadAsync())
    Console.WriteLine($"  {reader["data_source"],-12} {reader["cnt"]} rows");
await reader.CloseAsync();

await using var sample = conn.CreateCommand();
sample.CommandText = "SELECT TOP 5 food_name, common_allergens FROM dbo.FOOD WHERE data_source='PhilFCT' ORDER BY food_id";
await using var sr = await sample.ExecuteReaderAsync();
Console.WriteLine("\nSample PhilFCT rows:");
while (await sr.ReadAsync())
    Console.WriteLine($"  {sr["food_name"],-35} allergens: {sr["common_allergens"] ?? "(none)"}");

Console.WriteLine($"\nDone. {executed} batches executed.");
