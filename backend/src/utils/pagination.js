const MAX_PAGE_SIZE = 100;

// Page and page size from query parameters. Invalid values fall back to the
// defaults, and the page size is capped, so one request can't pull a whole
// collection.
export const parsePagination = (page, limit, defaultLimit) => {
  const pageNum = Math.max(1, Math.floor(Number(page)) || 1);
  const limitNum = Math.min(MAX_PAGE_SIZE, Math.max(1, Math.floor(Number(limit)) || defaultLimit));
  return { page: pageNum, limit: limitNum, skip: (pageNum - 1) * limitNum };
};

export const pageInfo = (total, { page, limit }) => ({
  totalPages: Math.ceil(total / limit),
  currentPage: page,
});
