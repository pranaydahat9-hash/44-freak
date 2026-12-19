/** Clear only this device after deletion; other sessions belong to the deleted account. */
export async function deleteAccountAndSignOut(
  removeAccount: () => Promise<unknown>,
  localSignOut: (options: { scope: "local" }) => Promise<unknown>,
): Promise<void> {
  await removeAccount();
  await localSignOut({ scope: "local" });
}
