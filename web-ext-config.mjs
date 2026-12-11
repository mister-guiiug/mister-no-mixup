// web-ext configuration (lint / run / build) — source = extension/
export default {
  sourceDir: "extension",
  build: {
    overwriteDest: true,
    filename: "mister-claude-contexts-{version}.zip",
  },
};
