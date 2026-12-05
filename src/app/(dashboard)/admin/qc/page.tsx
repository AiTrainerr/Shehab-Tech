import { redirect } from "next/navigation"

// Recording review now happens from the Applications page: open an application and
// use its review screen to listen, accept, reject or request a re-record.
export default function AdminQcPage() {
  redirect("/admin/applications")
}
