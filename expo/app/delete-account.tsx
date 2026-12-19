import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { supabase } from "@/integrations/supabase/client";
import { deleteAccountAndSignOut } from "@/lib/account-deletion";
import { ApiError, deleteAccount } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { BackendUnavailableError } from "@/lib/lovable-api";
import { useSession } from "@/lib/supabase-auth";
import { space } from "@/lib/theme";

const close = () => (router.canGoBack() ? router.back() : router.replace("/"));

export default function DeleteAccountScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { session, loading } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Nothing to delete without an account; also closes the sheet once the deleted account is signed out.
  useEffect(() => {
    if (!loading && !session) close();
  }, [loading, session]);

  const remove = async () => {
    setError("");
    setBusy(true);
    try {
      await deleteAccountAndSignOut(deleteAccount, (options) => supabase.auth.signOut(options));
      toast.show({ message: "Your account was deleted" });
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) {
        toast.show({
          message: "Your account was not deleted. Sign in again, then delete your account.",
        });
        await supabase.auth.signOut({ scope: "local" });
      } else if (failure instanceof BackendUnavailableError) {
        setError("Accounts cannot be reached in this preview.");
      } else {
        setError("Your account could not be deleted. Check your connection and try again.");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView
      className="bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{
        ...readable,
        padding: space.margin,
        paddingBottom: insets.bottom + space.margin,
        gap: space.item,
      }}
    >
      <Text className="text-[15px] leading-[22px]">
        This permanently deletes your account{session?.user.email ? ` (${session.user.email})` : ""}{" "}
        and everything we hold about it: your email address and any name and picture from Google. It
        cannot be undone.
      </Text>
      <Text className="text-[15px] leading-[22px] text-muted-foreground">
        Your fleet, orders and plans are stored only on this phone and stay here. Road routes on the
        Map will need a new account.
      </Text>
      {error ? <Text className="text-[13px] text-destructive">{error}</Text> : null}
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={remove}
        className="min-h-[52px] items-center justify-center rounded-control bg-destructive px-4 py-3 active:opacity-80"
        style={{ opacity: busy ? 0.6 : 1 }}
      >
        <Text className="font-semibold text-destructive-foreground">
          {busy ? "Deleting" : "Delete my account"}
        </Text>
      </Pressable>
      <Button variant="ghost" disabled={busy} onPress={close}>
        Keep my account
      </Button>
    </ScrollView>
  );
}
