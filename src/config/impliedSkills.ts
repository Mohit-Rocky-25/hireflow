/**
 * Child skills whose demonstrated use can only mean the parent skill: a FastAPI service is Python,
 * Embedded C drivers are C. Frameworks that run on several languages (Spring Boot: Java or Kotlin;
 * Android: Java or Kotlin) are deliberately absent, so they never "prove" one particular language.
 */
export const SINGLE_PARENT_IMPLICATIONS: ReadonlySet<string> = new Set([
  'fastapi',
  'django',
  'flask',
  'pytorch',
  'scikit_learn',
  'embedded_c',
  'typescript',
  'jetpack_compose',
  'kotlin_coroutines',
]);
