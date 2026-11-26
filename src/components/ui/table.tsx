import * as React from "react"

export function Table({ className = "", children, ...props }: React.TableHTMLAttributes<HTMLTableElement>) {
  return (
    <div className="w-full overflow-x-auto border border-[#e2e8f0] rounded-lg bg-white">
      <table className={`w-full text-start text-sm border-collapse tabular-nums ${className}`} {...props}>
        {children}
      </table>
    </div>
  )
}

export function TableHeader({ className = "", children, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <thead className={`bg-[#f8fafc] border-b border-[#e2e8f0] text-xs font-semibold text-[#475569] ${className}`} {...props}>{children}</thead>
}

export function TableBody({ className = "", children, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody className={`divide-y divide-[#e2e8f0] text-[#0f172a] ${className}`} {...props}>{children}</tbody>
}

export function TableRow({ className = "", children, ...props }: React.HTMLAttributes<HTMLTableRowElement>) {
  return <tr className={`hover:bg-[#f8fafc] transition-colors ${className}`} {...props}>{children}</tr>
}

export function TableHead({ className = "", children, ...props }: React.ThHTMLAttributes<HTMLTableCellElement>) {
  return <th className={`px-4 py-3 text-start font-semibold ${className}`} {...props}>{children}</th>
}

export function TableCell({ className = "", children, ...props }: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={`px-4 py-3 text-start align-middle ${className}`} {...props}>{children}</td>
}
