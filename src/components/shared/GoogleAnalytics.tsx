import Script from "next/script";
import { GA_MEASUREMENT_ID, gaInitScript } from "@/lib/gtag";

export function GoogleAnalytics() {
  return (
    <>
      <Script
        strategy="afterInteractive"
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
      />
      <Script
        id="google-analytics"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{
          __html: gaInitScript(),
        }}
      />
    </>
  );
}
