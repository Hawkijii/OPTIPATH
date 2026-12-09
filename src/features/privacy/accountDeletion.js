export const DELETE_ACCOUNT_CONFIRMATION = 'DELETE MY ACCOUNT';

export function isDeleteAccountConfirmationValid(value) {
  return typeof value === 'string'
    && value.trim().toUpperCase() === DELETE_ACCOUNT_CONFIRMATION;
}
