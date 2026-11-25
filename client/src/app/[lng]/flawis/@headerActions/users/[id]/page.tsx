import SearchUser from "../_components/search-user";

export default async function HeaderActions({
  params,
}: {
  params: Promise<{ lng: string }>;
}) {
  return <SearchUser />;
}
