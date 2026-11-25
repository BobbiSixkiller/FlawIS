import { getFormLibrary } from "@/lib/reviews/actions";
import SearchForm from "./_components/search-form";

export default async function FormControls() {
  return <SearchForm forms={await getFormLibrary()} />;
}
