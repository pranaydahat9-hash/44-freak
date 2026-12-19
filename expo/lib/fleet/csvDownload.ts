import { Share } from "react-native";

export async function downloadCsv(filename: string, csvContent: string): Promise<boolean> {
  try {
    await Share.share({ title: filename, message: csvContent });
    return true;
  } catch {
    return false;
  }
}
