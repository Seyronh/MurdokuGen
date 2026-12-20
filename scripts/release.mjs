import semanticRelease from "@semantic-release/core";
import {
  getLogger,
  resolveConfig,
  resolveEnvCi,
} from "@semantic-release/core";

const cwd = process.cwd();
const env = process.env;
const envCi = resolveEnvCi({ env, cwd });
const context = {
  cwd,
  env,
  stdout: process.stdout,
  stderr: process.stderr,
  envCi,
};
context.logger = getLogger(context);

const { options, plugins } = await resolveConfig(context, {}, {
  buildPlugins: true,
});

if (envCi.isCi && envCi.isPr && !options.noCi) {
  context.logger.log(
    "This run was triggered by a pull request and therefore a new version won't be published.",
  );
  process.exit(0);
}

if (!envCi.isCi && !options.dryRun && !options.noCi) {
  options.dryRun = true;
  context.logger.warn(
    "This run was not triggered in a known CI environment, running in dry-run mode.",
  );
}

context.options = options;

try {
  await semanticRelease({ context, plugins });
} catch {
  process.exitCode = 1;
}
