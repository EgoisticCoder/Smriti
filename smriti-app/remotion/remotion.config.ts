import { Config } from "@remotion/cli/config";

Config.setChromiumMultiProcessOnLinux(false);
Config.setChromiumOpenGlRenderer("swangle");
Config.setConcurrency(2);
