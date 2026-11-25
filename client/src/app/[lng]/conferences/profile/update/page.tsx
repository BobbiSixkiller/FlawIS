import { getMe } from "@/app/[lng]/(auth)/actions";
import UserForm from "@/app/[lng]/(auth)/_components/user-form";
import { headers } from "next/headers";

export default async function UpdateProfilePage({
  params,
}: {
  params: Promise<{ lng: string }>;
}) {
  const headerStore = await headers();
  const host = headerStore.get("host") || ""; // Get the hostname from the request
  const subdomain = host.split(".")[0]; // Parse the subdomain (assuming subdomain is the first part)

  const user = await getMe();

  // eslint-disable-next-line flawis/server-route-composition -- The profile route is a single editable form with browser-side validation and uploads.
  return <UserForm user={user} namespace="profile" subdomain={subdomain} />;
}
