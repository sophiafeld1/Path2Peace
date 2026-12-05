// Google Ads source ids for the inquiry email (landing-page plan, section 3).
//
// The ad's Final URL suffix adds `campaignid={campaignid}&adgroupid={adgroupid}`. Only those two
// keys are read; gclid, utm values and everything else are ignored here. The ids are kept in
// sessionStorage (this tab only, gone when it closes), so a visitor who browses before using
// /contact still carries them. They leave the browser only inside a submitted inquiry, and are
// never sent to Google Analytics.

export interface AdSource {
  campaignid: string;
  adgroupid: string;
}

const KEY = "p2p-ad-source";
const DIGITS = /^\d{1,20}$/;

export function isValidSourceId(value: unknown): value is string {
  return typeof value === "string" && DIGITS.test(value);
}

// Save the ids from the current address, if it has any valid ones. Safe to call repeatedly.
export function captureAdSource(): void {
  try {
    const params = new URLSearchParams(window.location.search);
    const campaignid = params.get("campaignid") ?? "";
    const adgroupid = params.get("adgroupid") ?? "";
    if (!isValidSourceId(campaignid) && !isValidSourceId(adgroupid)) return;
    const rec: AdSource = {
      campaignid: isValidSourceId(campaignid) ? campaignid : "",
      adgroupid: isValidSourceId(adgroupid) ? adgroupid : "",
    };
    window.sessionStorage.setItem(KEY, JSON.stringify(rec));
  } catch {
    // Storage blocked: the source is reported as unknown. Accepted gap.
  }
}

export function readAdSource(): AdSource {
  try {
    const rec = JSON.parse(window.sessionStorage.getItem(KEY) ?? "null") as Partial<AdSource> | null;
    return {
      campaignid: isValidSourceId(rec?.campaignid) ? rec!.campaignid! : "",
      adgroupid: isValidSourceId(rec?.adgroupid) ? rec!.adgroupid! : "",
    };
  } catch {
    return { campaignid: "", adgroupid: "" };
  }
}
