import { NextRequest, NextResponse } from "next/server";
import { saveProjectAsTemplate } from "@/server/templates";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { projectId, name } = body;

  if (!projectId || !name) {
    return NextResponse.json(
      { error: "projectId and name are required" },
      { status: 400 },
    );
  }

  const tmpl = saveProjectAsTemplate(projectId, name);
  if (!tmpl) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  return NextResponse.json(tmpl, { status: 201 });
}
