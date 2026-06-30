import { Contribution } from "../../data/contracts";

export interface ContributionDetailListProps {
  items: Contribution[];
}

const KIND_LABELS: Record<string, string> = {
  commit: "Commit",
  "pr-create": "PR opened",
  "pr-close": "PR closed",
  "pr-review": "PR review",
  "wi-create": "Work item created",
  "wi-resolve": "Work item resolved",
  "wi-close": "Work item closed",
  changeset: "TFVC changeset",
};

export function ContributionDetailList({
  items,
}: ContributionDetailListProps): JSX.Element {
  if (items.length === 0) {
    return <p className="muted">No contributions for this selection.</p>;
  }

  return (
    <ul className="detail-list">
      {items.map((item) => (
        <li key={item.id} className="detail-item">
          <span className="detail-kind">{KIND_LABELS[item.kind] ?? item.kind}</span>
          {item.url ? (
            <a href={item.url} target="_blank" rel="noreferrer">
              {item.title}
            </a>
          ) : (
            <span>{item.title}</span>
          )}
          {item.subtitle && <span className="detail-sub">{item.subtitle}</span>}
          <time className="detail-time">{item.date.slice(0, 10)}</time>
        </li>
      ))}
    </ul>
  );
}
