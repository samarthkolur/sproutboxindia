import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useTranslate } from "./LanguageProvider";

function Label({ text }: { text: string }) {
  const t = useTranslate();
  return <p>{t(text)}</p>;
}

describe("useTranslate", () => {
  it("falls back to English outside the provider instead of throwing", () => {
    render(<Label text="Yield" />);
    expect(screen.getByText("Yield")).toBeInTheDocument();
  });
});
