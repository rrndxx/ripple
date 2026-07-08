import { PresentationView } from "@/components/teacher/presentation-view";

type SearchParams = {
  studentId?: string;
  hideNames?: string;
  t?: string;
};

export default async function PresentationPage(props: {
  params: Promise<{ roomCode: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const params = await props.params;
  const searchParams = await props.searchParams;

  return (
    <PresentationView
      roomCode={params.roomCode.toUpperCase()}
      initialStudentId={searchParams.studentId}
      initialHideNames={searchParams.hideNames === "true"}
    />
  );
}
