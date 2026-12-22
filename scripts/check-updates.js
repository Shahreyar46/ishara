// Asks GitHub for the newest release the way an installed copy does: once as
// an old version, which must hear about it, and once as that version.
const { Updates } = require("../app/updates");

const as = (version) =>
  new Updates({ app: { getVersion: () => version, isPackaged: true } });
async function main() {
  const found = await as("0.0.1").latest();
  if (!found) throw Error("An older copy was not told about a release.");
  if (await as(found.version).latest())
    throw Error("The newest copy was told to update.");
  console.log(
    "::notice title=Updates work::An older copy finds " + found.version,
  );
}
main().catch((error) => {
  console.error("::error::" + error.message);
  process.exitCode = 1;
});
