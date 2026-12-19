import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";
import { readable } from "@/lib/layout";
import { privacySections, privacyUpdated } from "@/lib/privacy";
import { space } from "@/lib/theme";

export default function PrivacyScreen() {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{
        ...readable,
        paddingHorizontal: space.margin,
        paddingTop: space.inset,
        paddingBottom: insets.bottom + space.group,
      }}
    >
      <Text className="text-[13px] text-muted-foreground">
        VoltFleet Optimizer. Last updated {privacyUpdated}.
      </Text>
      {privacySections.map((section) => (
        <View key={section.heading} className="mt-group gap-item">
          <Text accessibilityRole="header" className="text-[17px] font-semibold">
            {section.heading}
          </Text>
          {section.body.map((paragraph) => (
            <Text key={paragraph} className="text-[15px] leading-[22px]">
              {paragraph}
            </Text>
          ))}
        </View>
      ))}
    </ScrollView>
  );
}
