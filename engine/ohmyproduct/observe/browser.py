from pathlib import Path
from playwright.async_api import async_playwright, TimeoutError as PWTimeout
from .models import ObservationInput, UIObservation


def _dom_outline(page_content: str) -> str:
    from bs4 import BeautifulSoup
    soup = BeautifulSoup(page_content, "html.parser")
    lines = []

    def walk(el, depth):
        if depth > 3 or not hasattr(el, "name") or not el.name:
            return
        attrs = []
        if el.get("id"):
            attrs.append(f'#{el["id"]}')
        if el.get("class"):
            attrs.append(f'.{" ".join(el["class"][:2])}')
        lines.append("  " * (depth - 1) + f"<{el.name}{' ' + ' '.join(attrs) if attrs else ''}>")
        for child in el.children:
            walk(child, depth + 1)

    walk(soup.body or soup, 1)
    return "\n".join(lines[:200])


async def capture(input: ObservationInput, output_dir: Path) -> UIObservation:
    output_dir.mkdir(parents=True, exist_ok=True)
    screenshots = []
    console_errors = []
    network_errors = []
    dom_outline = ""

    try:
        async with async_playwright() as pw:
            browser = await pw.chromium.launch(headless=True)

            async def _capture_viewport(width: int, height: int, suffix: str) -> str | None:
                ctx = await browser.new_context(viewport={"width": width, "height": height})
                page = await ctx.new_page()
                page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
                page.on("requestfailed", lambda req: network_errors.append(f"{req.method} {req.url}"))
                try:
                    await page.goto(input.url, timeout=15000, wait_until="domcontentloaded")
                except PWTimeout:
                    await ctx.close()
                    return None
                path = str(output_dir / f"screenshot_{suffix}.png")
                await page.screenshot(path=path, full_page=False)
                await ctx.close()
                return path

            # Desktop
            desktop_path = await _capture_viewport(1280, 800, "desktop")
            if desktop_path is None:
                await browser.close()
                return UIObservation(url=input.url, runtime_unavailable=True)
            screenshots.append(desktop_path)

            # DOM outline (reuse a fresh page)
            ctx2 = await browser.new_context(viewport={"width": 1280, "height": 800})
            page2 = await ctx2.new_page()
            try:
                await page2.goto(input.url, timeout=15000, wait_until="domcontentloaded")
                content = await page2.content()
                dom_outline = _dom_outline(content)

                # A11y tree (max 50 nodes)
                snapshot = await page2.accessibility.snapshot()
                if snapshot:
                    nodes = []
                    def collect(node, depth=0):
                        if len(nodes) >= 50:
                            return
                        role = node.get("role", "")
                        name = node.get("name", "")
                        nodes.append(f"{'  ' * depth}{role}: {name}".rstrip(": "))
                        for child in node.get("children", []):
                            collect(child, depth + 1)
                    collect(snapshot)
                    dom_outline += "\n\n--- A11Y ---\n" + "\n".join(nodes)
            except Exception:
                pass
            await ctx2.close()

            # Mobile
            if input.mobile:
                mobile_path = await _capture_viewport(390, 844, "mobile")
                if mobile_path:
                    screenshots.append(mobile_path)

            await browser.close()

    except Exception:
        return UIObservation(url=input.url, runtime_unavailable=True)

    return UIObservation(
        url=input.url,
        screenshots=screenshots,
        dom_outline=dom_outline,
        console_errors=console_errors,
        network_errors=network_errors,
    )
