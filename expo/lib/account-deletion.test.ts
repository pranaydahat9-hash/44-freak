import { expect, test } from "bun:test";

import { deleteAccountAndSignOut } from "./account-deletion";

test("successful deletion clears this device even if remote logout reports a failure", async () => {
  const calls: string[] = [];
  await deleteAccountAndSignOut(
    async () => {
      calls.push("deleted");
    },
    async ({ scope }) => {
      calls.push(scope);
      return { error: new Error("Remote logout unavailable") };
    },
  );
  expect(calls).toEqual(["deleted", "local"]);
});

test("failed deletion does not report success or sign out", async () => {
  let signedOut = false;
  await expect(
    deleteAccountAndSignOut(
      async () => {
        throw new Error("Deletion failed");
      },
      async () => {
        signedOut = true;
      },
    ),
  ).rejects.toThrow("Deletion failed");
  expect(signedOut).toBe(false);
});
