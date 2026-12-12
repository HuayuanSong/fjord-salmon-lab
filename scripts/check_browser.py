"""Exercise the running static site in Chromium. See README for setup."""

import csv
import os
import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def exercise(browser, url, *, mobile):
    page = browser.new_page(
        viewport={"width": 390, "height": 844} if mobile else {"width": 1366, "height": 850},
        reduced_motion="reduce" if mobile else "no-preference",
    )
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    if mobile:
        # Exercise the fallback with the same controls used for a real worker.
        page.add_init_script("window.Worker = undefined")
    page.goto(url)
    control = page.locator
    expect(control("#chart path")).to_have_count(3, timeout=15000)
    if not mobile:
        assert page.workers, "The module worker did not start"

    def settled():
        expect(control(".main-lab")).to_have_attribute("aria-busy", "false")
        expect(control("#download")).to_be_enabled()

    for name in ("calm", "lice", "response", "warm"):
        control(f"[data-preset={name}]").click()
        settled()
        expect(control("#scene-title")).to_have_text(control(f"[data-preset={name}] strong").inner_text())

    if mobile:
        control("#toggle-settings").click()
    control("#warming").press("Home")
    settled()
    expect(control("#scene-title")).to_have_text("Your own experiment")
    control("#reset-settings").click()
    settled()
    expect(control("#warming")).to_have_value("3")
    expect(control("#scene-title")).to_have_text("A warmer season")

    advanced = control("[data-dialog=advanced]")
    advanced.click()
    control("#adv-fish").fill("0")
    control("#apply-advanced").click()
    expect(control("#info-dialog")).to_be_visible()
    control("#adv-fish").fill("1000")
    control("#adv-weight").fill("50")
    control("#apply-advanced").click()
    settled()
    expect(advanced).to_be_focused()
    control("#infestation").uncheck()
    control("#treatment").uncheck()
    control("#warming").press("Home")
    control("#feed").evaluate("""field => {
        for (let value = 120; value >= 65; value -= 5) {
            field.value = value;
            field.dispatchEvent(new Event('input', {bubbles: true}));
        }
    }""")
    settled()
    expect(control("#fish-count")).to_have_text("1,000")
    ticks = control("#chart text").all_text_contents()[1:6]
    assert len(set(ticks)) == 5, ticks

    for metric in ("N", "W", "lice", "B"):
        control(f"[data-metric={metric}]").click()
        supported = metric in ("B", "lice")
        expect(control("#chart polygon")).to_have_count(int(supported))
        assert control("#band-control").is_visible() == supported
        assert control("#band-note").is_visible() == supported
    control("#show-band").uncheck()
    expect(control("#band-note")).to_be_hidden()
    expect(control("#chart polygon")).to_have_count(0)

    control("#show-lice").click()
    expect(control("#parasite-note")).to_be_visible()
    control("#speed").select_option("60")
    control("#time").press("End")
    expect(control("#day-number")).to_have_text("365")
    expect(control("#play-label")).to_have_text("Replay")
    control("#play").click()
    page.wait_for_function("Number(document.querySelector('#time').value) > 2 && Number(document.querySelector('#time').value) < 365")
    control("#play").click()
    expect(control("#play-label")).to_have_text("Play season")
    control("#rewind").click()
    expect(control("#time")).to_have_value("0")
    control("#jump-end").click()
    expect(control("#day-number")).to_have_text("365")

    with page.expect_download() as download:
        control("#download").click()
    with Path(download.value.path()).open(encoding="utf-8-sig", newline="") as stream:
        rows = list(csv.DictReader(stream, strict=True))
    assert len(rows) == 366
    for day, row in enumerate(rows):
        assert None not in row and None not in row.values()
        assert int(row["day"]) == day
        assert float(row["setting_feed"]) == 0.65
        assert float(row["setting_warming"]) == -3
        assert row["biomass_t"] == row["biomass_without_parasites_t"]
    expect(control("#fish-count")).to_have_text(f"{float(rows[-1]['fish_alive']):,.0f}")
    expect(control("#biomass")).to_have_text(f"{float(rows[-1]['biomass_t']):.1f} t")
    control("[data-dialog=guide]").first.click()
    page.keyboard.press("Escape")
    expect(control("#info-dialog")).to_be_hidden()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    target = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4387/"
    with sync_playwright() as pw:
        chromium = pw.chromium.launch(executable_path=os.getenv("PLAYWRIGHT_EXECUTABLE_PATH"))
        for narrow in (False, True):
            exercise(chromium, target, mobile=narrow)
            print("Passed mobile fallback" if narrow else "Passed desktop worker")
        chromium.close()
