export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    // Bodies are written as unwrapped paragraphs; keep the header rules strict.
    'body-max-line-length': [0],
  },
};
