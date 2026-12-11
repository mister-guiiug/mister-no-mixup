// web-ext configuration (lint / run / build) — source = extension/
export default {
  sourceDir: "extension",
  build: {
    overwriteDest: true,
    filename: "mister-no-mixup-{version}.zip",
  },
};
