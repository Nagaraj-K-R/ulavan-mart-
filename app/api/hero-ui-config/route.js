import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";

const CONFIG_PATH = path.join(process.cwd(), ".hero-ui-config.json");

const DEFAULT_CONFIG = {
  slideOrder: [],
  headingColor: "#0B311E",
  accentColor: "#68B82B",
};

async function readConfig() {
  try {
    const raw = await fs.readFile(CONFIG_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return {
      slideOrder: Array.isArray(parsed?.slideOrder) ? parsed.slideOrder : [],
      headingColor: typeof parsed?.headingColor === "string" && parsed.headingColor ? parsed.headingColor : "#0B311E",
      accentColor: typeof parsed?.accentColor === "string" && parsed.accentColor ? parsed.accentColor : "#68B82B",
    };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

export async function GET() {
  const config = await readConfig();
  return NextResponse.json({ success: true, config });
}

export async function PUT(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const current = await readConfig();
    const next = {
      slideOrder: Array.isArray(body?.slideOrder) ? body.slideOrder : current.slideOrder,
      headingColor: typeof body?.headingColor === "string" && body.headingColor ? body.headingColor : current.headingColor,
      accentColor: typeof body?.accentColor === "string" && body.accentColor ? body.accentColor : current.accentColor,
    };
    await fs.writeFile(CONFIG_PATH, JSON.stringify(next, null, 2), "utf8");
    return NextResponse.json({ success: true, config: next });
  } catch (err) {
    return NextResponse.json(
      { success: false, message: err?.message || "Failed to save hero UI config" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    const next = { ...DEFAULT_CONFIG };
    await fs.writeFile(CONFIG_PATH, JSON.stringify(next, null, 2), "utf8");
    return NextResponse.json({ success: true, config: next });
  } catch (err) {
    return NextResponse.json(
      { success: false, message: err?.message || "Failed to reset hero UI config" },
      { status: 500 }
    );
  }
}

