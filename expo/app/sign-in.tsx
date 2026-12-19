import { router } from "expo-router";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SvgXml } from "react-native-svg";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { lovable, NativeSignInError } from "@/integrations/lovable";
import { readable } from "@/lib/layout";
import { signIn, signUp, useSession } from "@/lib/supabase-auth";
import { space } from "@/lib/theme";

// Google's own mark, unchanged, as its branding rules require.
const googleMark = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>`;

export default function SignInScreen() {
  const insets = useSafeAreaInsets();
  const { session } = useSession();
  const [creating, setCreating] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<"google" | "email" | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!session) return;
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }, [session]);

  const google = async () => {
    setError("");
    setBusy("google");
    const result = await lovable.auth.signInWithOAuth("google");
    setBusy(null);
    // Closing the browser is a choice, not a failure.
    if (
      result.error &&
      !(result.error instanceof NativeSignInError && result.error.code === "cancelled")
    ) {
      setError("Google sign-in did not finish. Try again.");
    }
  };

  const submit = async () => {
    setError("");
    setNotice("");
    const address = email.trim();
    if (!address.includes("@")) return setError("Enter your email address.");
    if (password.length < 6) return setError("Enter a password of at least 6 characters.");
    setBusy("email");
    try {
      if (creating) {
        await signUp(address, password);
        setNotice("Check your email for a confirmation link, then sign in here.");
        setCreating(false);
      } else {
        await signIn(address, password);
      }
    } catch {
      setError(
        creating
          ? "The account could not be created. Try another email or a longer password."
          : "That email and password did not match an account. If you just signed up, confirm your email first.",
      );
    } finally {
      setBusy(null);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        className="bg-background"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          ...readable,
          padding: space.margin,
          paddingBottom: insets.bottom + space.margin,
          gap: space.item,
        }}
      >
        <Text className="text-[15px] text-muted-foreground">
          Signing in unlocks road routes and turn directions on the Map. Your fleet, orders and
          plans stay on this phone.
        </Text>

        <Pressable
          accessibilityRole="button"
          disabled={busy !== null}
          onPress={google}
          className="min-h-[48px] flex-row items-center justify-center rounded-full border border-[#747775] bg-[#FFFFFF] px-[12px] active:opacity-70 dark:border-[#8E918F] dark:bg-[#131314]"
          style={{ gap: 10, opacity: busy === "google" ? 0.6 : 1 }}
        >
          <View accessible={false}>
            <SvgXml xml={googleMark} width={18} height={18} />
          </View>
          <Text className="text-[14px] font-medium leading-[20px] text-[#1F1F1F] dark:text-[#E3E3E3]">
            Continue with Google
          </Text>
        </Pressable>

        <View className="my-stack flex-row items-center gap-item">
          <View className="h-hairline flex-1 bg-border" />
          <Text className="text-[13px] text-muted-foreground">or with email</Text>
          <View className="h-hairline flex-1 bg-border" />
        </View>

        <Input
          value={email}
          onChangeText={setEmail}
          placeholder="Email"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          accessibilityLabel="Email"
        />
        <Input
          value={password}
          onChangeText={setPassword}
          placeholder="Password"
          secureTextEntry
          autoCapitalize="none"
          autoComplete={creating ? "new-password" : "current-password"}
          textContentType={creating ? "newPassword" : "password"}
          accessibilityLabel="Password"
          onSubmitEditing={submit}
        />
        {error ? <Text className="text-[13px] text-destructive">{error}</Text> : null}
        {notice ? <Text className="text-[13px] text-foreground">{notice}</Text> : null}
        <Button onPress={submit} disabled={busy !== null} className="min-h-[52px]">
          {busy === "email" ? "One moment" : creating ? "Create account" : "Sign in"}
        </Button>
        <Button
          variant="ghost"
          onPress={() => {
            setCreating(!creating);
            setError("");
          }}
        >
          {creating ? "I already have an account" : "Create an account with email"}
        </Button>
        <Text className="text-center text-[13px] text-muted-foreground">
          Your account can be deleted at any time in Settings.
        </Text>
        <Button variant="ghost" onPress={() => router.push("/privacy")}>
          Privacy policy
        </Button>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
