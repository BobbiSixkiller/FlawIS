import { getMe } from "@/app/[lng]/(auth)/actions";
import UserForm from "@/app/[lng]/(auth)/_components/user-form";
import { getSubdomain } from "@/lib/utilsServer";

export default async function UpdateProfilePage(props: {
  params: Promise<{ lng: string }>;
}) {
  const user = await getMe();

  const subdomain = await getSubdomain();

  // eslint-disable-next-line flawis/server-route-composition -- The profile route is a single editable form with browser-side validation and uploads.
  return (
    <div className="flex justify-center items-center">
      <UserForm user={user} namespace="profile" subdomain={subdomain} />
    </div>
  );
}
