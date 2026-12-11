const { dialog } = require("electron");

// Only the test launcher requires this module; packaged source never reads TEST variables.
dialog.showOpenDialog = async (options) => {
  const files = options.properties.includes("openDirectory")
    ? [process.env.CONVERTBOX_TEST_DIRECTORY].filter(Boolean)
    : process.env.CONVERTBOX_TEST_INPUTS
      ? JSON.parse(process.env.CONVERTBOX_TEST_INPUTS)
      : [process.env.CONVERTBOX_TEST_INPUT].filter(Boolean);
  return { canceled: !files.length, filePaths: files };
};
dialog.showSaveDialog = async () => {
  const filePath = process.env.CONVERTBOX_TEST_OUTPUT;
  return { canceled: !filePath, filePath };
};

require("../../src/main/main");
