export function csvCell(value: unknown) {
  const text = String(value ?? '')
  const safe = /^(?:\s*[=+\-@＝＋－＠]|[\t\r\n])/u.test(text)
    ? `'${text}`
    : text
  return `"${safe.replaceAll('"', '""')}"`
}

export function csvDownload(
  filename: string,
  headings: string[],
  rows: unknown[][],
) {
  return new Response(
    `\uFEFF${[headings, ...rows].map((row) => row.map(csvCell).join(';')).join('\r\n')}\r\n`,
    {
      headers: {
        'Cache-Control': 'private, no-store',
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'X-Content-Type-Options': 'nosniff',
      },
    },
  )
}
