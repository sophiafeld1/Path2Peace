import { describe, expect, it } from "vitest";
import { cleanPageLocation, cleanReferrer, tidyAddressBar } from "../../src/lib/analytics/url";

const O = "https://www.pathtopeacepsychotherapy.com";

describe("cleanPageLocation (what GA is told)", () => {
  it("keeps the path only", () => expect(cleanPageLocation(`${O}/modalities/emdr`)).toBe(`${O}/modalities/emdr`));
  it("drops the fragment and unknown parameters", () =>
    expect(cleanPageLocation(`${O}/contact?email=a%40b.com&name=Jo&fbclid=x#form`)).toBe(`${O}/contact`));
  it("keeps allowlisted campaign parameters; drops utm_term, utm_content, campaignid", () =>
    expect(
      cleanPageLocation(
        `${O}/reston-therapy?utm_source=google&utm_medium=cpc&utm_campaign=search_1&utm_term=ptsd+therapist&utm_content=a&campaignid=123&adgroupid=4&gclid=Cj0K_x-1`,
      ),
    ).toBe(`${O}/reston-therapy?utm_source=google&utm_medium=cpc&utm_campaign=search_1&gclid=Cj0K_x-1`));
  it("drops allowlisted values that are unsafe or long", () => {
    expect(cleanPageLocation(`${O}/?utm_campaign=me%40x.com`)).toBe(`${O}/`);
    expect(cleanPageLocation(`${O}/?utm_source=${"a".repeat(101)}`)).toBe(`${O}/`);
    expect(cleanPageLocation(`${O}/?utm_source=a%20b`)).toBe(`${O}/`);
  });
  it("keeps gbraid/wbraid", () =>
    expect(cleanPageLocation(`${O}/reston-therapy?wbraid=Cl_x&utm_term=ptsd`)).toBe(`${O}/reston-therapy?wbraid=Cl_x`));
});

describe("cleanReferrer", () => {
  it("other site -> origin only", () =>
    expect(cleanReferrer("https://www.google.com/search?q=trauma+therapist", O)).toBe("https://www.google.com/"));
  it("same site -> path without query", () => expect(cleanReferrer(`${O}/faqs?x=1`, O)).toBe(`${O}/faqs`));
  it("empty or garbage -> empty", () => {
    expect(cleanReferrer("", O)).toBe("");
    expect(cleanReferrer("not a url", O)).toBe("");
  });
});

describe("tidyAddressBar (the raw address Google tags read)", () => {
  it("removes unsafe utm values", () => {
    expect(tidyAddressBar(`${O}/reston-therapy?utm_source=jane.doe%40example.com&utm_medium=cpc`)).toBe(
      "/reston-therapy?utm_medium=cpc",
    );
    expect(tidyAddressBar(`${O}/?utm_campaign=Jane%20Doe`)).toBe("/");
  });
  it("keeps a plain anchor, drops any other fragment", () => {
    expect(tidyAddressBar(`${O}/reston-therapy#fees`)).toBe(null);
    expect(tidyAddressBar(`${O}/reston-therapy#email=jane@example.com`)).toBe("/reston-therapy");
  });
  it("removes campaignid, adgroupid and utm_term; keeps click ids", () =>
    expect(tidyAddressBar(`${O}/reston-therapy?gbraid=0AAAAx-1&wbraid=Cl_x&utm_term=ptsd&campaignid=1#fees`)).toBe(
      "/reston-therapy?gbraid=0AAAAx-1&wbraid=Cl_x#fees",
    ));
  it("long safe gclid stays (the conversion linker needs it); unsafe gclid goes", () => {
    expect(tidyAddressBar(`${O}/?gclid=Cj0KCQ${"x".repeat(300)}`)).toBe(null);
    expect(tidyAddressBar(`${O}/?gclid=a%40b.com`)).toBe("/");
  });
});
