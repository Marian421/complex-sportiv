const app = require("./app");
const { port: PORT } = require("./config");

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
