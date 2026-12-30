import { useEffect } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeft, ArrowUpRight } from 'lucide-react'
import { identity, projects } from '../config'
import type { Issue, Project } from '../config'

function buildRefMap(project: Project): Map<string, string> {
  const map = new Map<string, string>()
  for (const issue of project.issues ?? []) {
    map.set(
      `#${issue.number}`,
      issue.url ?? `https://github.com/${issue.repo}/issues/${issue.number}`,
    )
  }
  for (const link of project.links) {
    const m = link.label.match(/#(\d+)/)
    if (m && link.url.startsWith('http')) map.set(`#${m[1]}`, link.url)
  }
  for (const [key, url] of Object.entries(project.refs ?? {})) map.set(key, url)
  return map
}

function linkifyRefs(text: string, refs: Map<string, string>) {
  return text.split(/(#\d+)/g).map((part, i) => {
    const url = /^#\d+$/.test(part) ? refs.get(part) : undefined
    return url ? (
      <a key={i} href={url} target="_blank" rel="noreferrer" className="link-underline">
        {part}
      </a>
    ) : (
      part
    )
  })
}

// An issue with a fix recorded on any card shows as fixed on every card.
const issueKey = (issue: Issue) => `${issue.repo}#${issue.number}`
const fixedIssues = new Set(
  projects
    .flatMap((p) => [...(p.issues ?? []), ...(p.fixedReports ?? [])])
    .filter((issue) => issue.fix)
    .map(issueKey),
)

function dotColor(issue: Issue) {
  return issue.state === 'open' && !fixedIssues.has(issueKey(issue))
    ? 'bg-green-500'
    : 'bg-purple-500'
}

/** `fixed` marks a list of earlier reports that got fixed, shown with blue dots. */
function IssueList({ issues, fixed = false }: { issues: Issue[]; fixed?: boolean }) {
  const groups = new Map<string, Issue[]>()
  for (const issue of issues) {
    groups.set(issue.repo, [...(groups.get(issue.repo) ?? []), issue])
  }
  return (
    <div className="mt-6 space-y-8">
      {[...groups.entries()].map(([repo, repoIssues]) => (
        <div key={repo}>
          <h3 className="text-sm font-medium text-muted-foreground">
            {repo} <span className="text-muted-foreground/60">({repoIssues.length})</span>
          </h3>
          <ul className="mt-3 space-y-1.5">
            {repoIssues.map((issue) => (
              <li key={issue.number} className="flex items-start gap-2.5">
                <span
                  className={`mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full ${fixed ? 'bg-blue-500' : dotColor(issue)}`}
                />
                <span className="text-[15px] leading-7">
                  <a
                    href={issue.url ?? `https://github.com/${repo}/issues/${issue.number}`}
                    target="_blank"
                    rel="noreferrer"
                    className="link-underline text-foreground/85"
                  >
                    <span className="text-muted-foreground">#{issue.number}</span> {issue.title}
                  </a>
                  {issue.note && <span className="text-muted-foreground"> [{issue.note}]</span>}
                  {issue.fix && (
                    <>
                      {' '}
                      <a
                        href={issue.fix.url}
                        target="_blank"
                        rel="noreferrer"
                        className="link-underline text-sm text-muted-foreground"
                      >
                        {issue.fix.label}
                      </a>
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

export default function ProjectDetail() {
  const { slug } = useParams()
  const project = projects.find((p) => p.slug === slug)

  useEffect(() => {
    window.scrollTo(0, 0)
    if (project) document.title = `${project.title} · ${identity.name}`
    return () => {
      document.title = `${identity.name} · Security Researcher & Open-Source Contributor`
    }
  }, [project])

  if (!project) {
    return (
      <main className="mx-auto max-w-[680px] px-6 py-32">
        <p>Project not found.</p>
        <Link to="/" className="link-underline mt-4 inline-block">
          ← Back home
        </Link>
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-[680px] px-6 pb-24">
      <div className="pt-10">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Back to portfolio
        </Link>
      </div>

      <article className="pt-12">
        <h1 className="font-serif-display text-4xl font-bold leading-[1.15] tracking-tight">
          {project.title}
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {project.org && `${project.org} · `}{project.period}
        </p>

        {project.summary && (
          <p className="mt-8 text-[18px] leading-8 text-foreground/85">{project.summary}</p>
        )}
        {project.description && (
          <p className="mt-4 text-[18px] leading-8 text-foreground/85">
            {linkifyRefs(project.description, buildRefMap(project))}
          </p>
        )}

        {project.tags.length > 0 && (
          <div className="mt-8 flex flex-wrap gap-2">
            {project.tags.map((t) => (
              <span
                key={t}
                className="rounded-full bg-secondary px-3 py-1 text-xs text-secondary-foreground"
              >
                {t}
              </span>
            ))}
          </div>
        )}

        {project.links.length > 0 && (
          <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2">
            {project.links.map((l) =>
              l.url.startsWith('/') ? (
                <Link
                  key={l.url}
                  to={l.url}
                  className="inline-flex items-center gap-1 text-sm link-underline"
                >
                  {l.label} <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              ) : (
                <a
                  key={l.url}
                  href={l.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-sm link-underline"
                >
                  {l.label} <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              ),
            )}
          </div>
        )}

        {project.privateReports && project.privateReports.length > 0 && (
          <section className="mt-14">
            <h2 className="font-serif-display text-xl font-bold tracking-tight">
              Private Reporting ({project.privateReports.length})
            </h2>
            <ul className="mt-6 space-y-2">
              {project.privateReports.map((report) => (
                <li key={`${report.project}-${report.title}`} className="flex items-start gap-2.5">
                  <span className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-purple-500" />
                  <div className="min-w-0">
                    {report.url ? (
                      <a
                        href={report.url}
                        target="_blank"
                        rel="noreferrer"
                        className="link-underline text-[15px] leading-7 text-foreground/85"
                      >
                        {report.project} — {report.title}
                      </a>
                    ) : (
                      <span className="text-[15px] leading-7 text-foreground/85">
                        {report.project} — {report.title}
                      </span>
                    )}
                    {report.note && (
                      <p className="mt-1 text-sm leading-6 text-muted-foreground">{report.note}</p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {project.issues && project.issues.length > 0 && (
          <section className="mt-14">
            <h2 className="font-serif-display text-xl font-bold tracking-tight">
              {project.privateReports || project.fixedReports ? 'Public Issues' : 'All issues reported'} ({project.issues.length})
            </h2>
            <IssueList issues={project.issues} />
          </section>
        )}

        {project.fixedReports && project.fixedReports.length > 0 && (
          <section className="mt-14">
            <h2 className="font-serif-display text-xl font-bold tracking-tight">
              Earlier Reports Fixed in {project.period.split(' ')[0]} ({project.fixedReports.length})
            </h2>
            <IssueList issues={project.fixedReports} fixed />
          </section>
        )}
      </article>
    </main>
  )
}
