import React from 'react';
import { CATEGORY_META } from '../api/client';

export default function CategoryBadge({ category }) {
  const meta = CATEGORY_META[category] || CATEGORY_META.Other;
  return (
    <span
      className="category-badge"
      style={{
        backgroundColor: meta.bg,
        borderColor: meta.border,
        color: meta.text,
      }}
    >
      <span className="category-dot" style={{ backgroundColor: meta.color }} />
      {category}
    </span>
  );
}

