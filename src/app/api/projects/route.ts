import { NextRequest, NextResponse } from "next/server";
import { listProjects, createProject } from "@/server/projects";
import { createProjectSchema } from "@/lib/validations/project";

export function GET() {
  const projects = listProjects();
  return NextResponse.json({ projects });
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const parsed = createProjectSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const created = createProject(parsed.data);
  return NextResponse.json(created, { status: 201 });
}
