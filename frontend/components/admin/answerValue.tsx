import type { FormAnswer } from "@/utils/api";

/**
 * One answer's value for admin views. File answers get an Open link and a
 * Download button (signed links, valid for an hour after the page loads).
 */
export default function AnswerValue({
  answer,
  empty = "—",
}: {
  answer: FormAnswer;
  empty?: React.ReactNode;
}) {
  if (answer.file) {
    return (
      <span className="koje-answer-file">
        <a href={answer.file.url} target="_blank" rel="noreferrer">
          <i className="bi bi-paperclip" aria-hidden="true" /> {answer.file.name}
        </a>
        <a
          href={answer.file.download_url}
          className="ul-btn ul-btn--sm ul-btn--outline"
          title={`Download ${answer.file.name}`}
        >
          <i className="bi bi-download" aria-hidden="true" /> Download
        </a>
      </span>
    );
  }
  return <>{answer.display || empty}</>;
}
