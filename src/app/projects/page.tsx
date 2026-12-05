import { prisma } from "@/lib/prisma"
import { PublicProjectsClient } from "./PublicProjectsClient"

// Project descriptions are rich text. The public list shows a plain-text summary,
// so strip the markup instead of printing tags (and entities) to visitors.
function toPlainText(value: string | null | undefined): string {
  if (!value) return ""
  let text = value
  // Unwrap escaped markup first, so "&lt;p&gt;" becomes "<p>" and then gets stripped.
  for (let i = 0; i < 3; i++) {
    const next = text
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
    if (next === text) break
    text = next
  }
  text = text.replace(/<[^>]*>/g, " ")
  return text.replace(/\s+/g, " ").trim()
}

// Public pages: cache the rendered page for 60s so a visit does not re-run the
// database queries. Admin edits show up within a minute.
export const revalidate = 60

export default async function ProjectsPage() {
  // Fetch only OPEN or IN_PROGRESS projects. A deployment without a database
  // (preview builds run without DATABASE_URL) still renders the page instead of
  // failing the whole build, so the public list degrades to "no open projects".
  const projects = await prisma.project.findMany({
    where: {
      status: { in: ["OPEN", "IN_PROGRESS"] }
    },
    include: {
      languages: true,
      _count: { select: { applications: true } },
      applications: {
        where: { status: { notIn: ['REJECTED'] } },
        include: { user: { select: { gender: true } } }
      }
    },
    orderBy: { createdAt: "desc" }
  }).catch((error) => {
    console.error("ProjectsPage: could not load projects", error)
    return []
  })

  // Format the project records
  const formattedProjects = projects.map(p => {
    const maleCount = p.applications.filter(a => a.user.gender === 'male').length;
    const femaleCount = p.applications.filter(a => a.user.gender === 'female').length;

    return {
      id: p.id,
      title: p.title,
      description: toPlainText(p.description),
      price: p.price,
      reqCountry: p.reqCountry,
      createdAt: p.createdAt.toISOString(),
      languages: p.languages.map(l => ({
        language: l.language,
        dialect: l.dialect,
        proficiency: l.proficiency
      })),
      applicationsCount: p._count.applications,
      recordingDuration: p.recordingDuration,
      durationUnit: p.durationUnit,
      pricingModel: p.pricingModel,
      executionOption: p.executionOption,
      targetMales: p.targetMales,
      targetFemales: p.targetFemales,
      currentMales: maleCount,
      currentFemales: femaleCount
    };
  })

  return <PublicProjectsClient initialProjects={formattedProjects} />
}
