import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { CompanyHeader, LanguageSwitch } from "../company-header";

describe("CompanyHeader", () => {
  it("shows the app name, the other apps link and the sign-out item", () => {
    const onSignOut = vi.fn();
    render(
      <CompanyHeader
        appName="Accounting"
        userName="Walk Person"
        onSignOut={onSignOut}
        appsHref="https://accounts.example.com"
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));

    expect(onSignOut).toHaveBeenCalledOnce();
    expect(screen.getByRole("link", { name: "Accounting" }).getAttribute("href")).toBe("/");
    expect(screen.getByRole("link", { name: "All apps" }).getAttribute("href")).toBe(
      "https://accounts.example.com",
    );
  });

  it("shows no user menu to a person who is not signed in", () => {
    render(<CompanyHeader appName="Sales Advantage" />);

    expect(screen.queryByRole("button")).toBeNull();
  });

  it("marks the current language and sends the selected one", () => {
    const onSelect = vi.fn();
    render(<LanguageSwitch current="th" onSelect={onSelect} />);

    fireEvent.click(screen.getByText("EN"));

    expect(onSelect).toHaveBeenCalledWith("en");
    expect(screen.getByText("ไทย").getAttribute("aria-current")).toBe("true");
  });
});
