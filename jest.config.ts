import type { Config } from "jest";
import nextJest from "next/jest.js";

const createJestConfig = nextJest({ dir: "./" });

const config: Config = {
  testEnvironment: "jsdom",
  roots: ["<rootDir>/tests/unit"],
  setupFilesAfterEnv: ["<rootDir>/tests/unit/setup.ts"],
  moduleNameMapper: {
    "^server-only$": "<rootDir>/tests/unit/mocks/empty.ts",
    "^react-markdown$": "<rootDir>/tests/unit/mocks/empty.ts",
    "^remark-gfm$": "<rootDir>/tests/unit/mocks/empty.ts",
    "^@/(.*)$": "<rootDir>/src/$1",
  },
};

export default createJestConfig(config);
