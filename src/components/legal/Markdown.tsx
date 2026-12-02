import { Fragment, type ReactNode } from "react";

/**
 * Minimal markdown renderer for the legal texts we own (headings, paragraphs, lists, tables, **bold**).
 * Not for user input. Placeholders like [DATUM VAN PUBLICATIE] are highlighted (visibly unfinished).
 */
export function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function inline(text: string, key: string): ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|\[[A-Z0-9][^\]]*\])/g).filter(Boolean);
  return parts.map((p, i) => {
    if (p.startsWith("**") && p.endsWith("**")) return <strong key={`${key}-${i}`}>{p.slice(2, -2)}</strong>;
    if (/^\[[A-Z0-9]/.test(p) && p.endsWith("]")) {
      return (
        <mark key={`${key}-${i}`} className="placeholder">
          {p}
        </mark>
      );
    }
    return <Fragment key={`${key}-${i}`}>{p}</Fragment>;
  });
}

export function Markdown({ source, renderSection }: { source: string; renderSection?: (heading: string) => ReactNode | undefined }) {
  const lines = source.split("\n");
  const out: ReactNode[] = [];
  let i = 0;
  let skip = false;
  while (i < lines.length) {
    const line = lines[i];
    const k = `l${i}`;
    if (line.startsWith("## ")) {
      const h = line.slice(3).trim();
      const custom = renderSection?.(h);
      skip = custom !== undefined;
      out.push(
        <h2 key={k} id={slug(h)}>
          {h}
        </h2>,
      );
      if (custom !== undefined) out.push(<Fragment key={`${k}-c`}>{custom}</Fragment>);
      i++;
      continue;
    }
    if (skip || !line.trim()) {
      i++;
      continue;
    }
    if (line.startsWith("# ")) {
      out.push(<h1 key={k}>{line.slice(2)}</h1>);
      i++;
    } else if (line.startsWith("- ")) {
      const items: string[] = [];
      while (i < lines.length && lines[i].startsWith("- ")) items.push(lines[i++].slice(2));
      out.push(
        <ul key={k}>
          {items.map((it, j) => (
            <li key={j}>{inline(it, `${k}-${j}`)}</li>
          ))}
        </ul>,
      );
    } else if (line.startsWith("|")) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].startsWith("|")) {
        const cells = lines[i].split("|").slice(1, -1).map((c) => c.trim());
        if (!cells.every((c) => /^-+$/.test(c))) rows.push(cells);
        i++;
      }
      const [head, ...body] = rows;
      out.push(
        <div className="table-scroll" key={k}>
          <table>
            <thead>
              <tr>
                {head.map((c, j) => (
                  <th key={j} scope="col">
                    {inline(c, `${k}-h${j}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {body.map((r, ri) => (
                <tr key={ri}>
                  {r.map((c, j) => (
                    <td key={j}>{inline(c, `${k}-${ri}-${j}`)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
    } else {
      const para: string[] = [];
      while (i < lines.length && lines[i].trim() && !/^(#|- |\|)/.test(lines[i])) para.push(lines[i++]);
      out.push(<p key={k}>{inline(para.join(" "), k)}</p>);
    }
  }
  return <>{out}</>;
}

/** Headings ("## ...") of a markdown text, for an in-page table of contents. */
export function headings(source: string): string[] {
  return source
    .split("\n")
    .filter((l) => l.startsWith("## "))
    .map((l) => l.slice(3).trim());
}
