// One card per skill. Add a file in skills/, then list it here; tests/ats/v6/skillCards.test.ts checks every card.
import type { SkillCard } from './schema';
import { accessibilityCard } from './skills/accessibility';
import { angularCard } from './skills/angular';
import { apiTestingCard } from './skills/api_testing';
import { aspnetCoreCard } from './skills/aspnet_core';
import { awsCard } from './skills/aws';
import { bashCard } from './skills/bash';
import { bootstrapCard } from './skills/bootstrap';
import { cCard } from './skills/c';
import { ciCdCard } from './skills/ci_cd';
import { communicationSkillsCard } from './skills/communication_skills';
import { cppCard } from './skills/cpp';
import { csharpCard } from './skills/csharp';
import { cssCard } from './skills/css';
import { cypressCard } from './skills/cypress';
import { dbmsFundamentalsCard } from './skills/dbms_fundamentals';
import { designPatternsCard } from './skills/design_patterns';
import { djangoCard } from './skills/django';
import { dockerCard } from './skills/docker';
import { dsaCard } from './skills/dsa';
import { expressCard } from './skills/express';
import { fastapiCard } from './skills/fastapi';
import { figmaCard } from './skills/figma';
import { firebaseCard } from './skills/firebase';
import { flaskCard } from './skills/flask';
import { gitCard } from './skills/git';
import { githubCard } from './skills/github';
import { goCard } from './skills/go';
import { graphqlCard } from './skills/graphql';
import { grpcCard } from './skills/grpc';
import { hibernateCard } from './skills/hibernate';
import { htmlCard } from './skills/html';
import { javaCard } from './skills/java';
import { javaBuildToolsCard } from './skills/java_build_tools';
import { javascriptCard } from './skills/javascript';
import { jestCard } from './skills/jest';
import { jqueryCard } from './skills/jquery';
import { junitCard } from './skills/junit';
import { jwtAuthCard } from './skills/jwt_auth';
import { kafkaCard } from './skills/kafka';
import { kubernetesCard } from './skills/kubernetes';
import { laravelCard } from './skills/laravel';
import { linuxCard } from './skills/linux';
import { materialUiCard } from './skills/material_ui';
import { messageQueuesCard } from './skills/message_queues';
import { microfrontendsCard } from './skills/microfrontends';
import { microservicesCard } from './skills/microservices';
import { mongodbCard } from './skills/mongodb';
import { mysqlCard } from './skills/mysql';
import { nestjsCard } from './skills/nestjs';
import { nextJsCard } from './skills/next_js';
import { nodeJsCard } from './skills/node_js';
import { npmCard } from './skills/npm';
import { nuxtjsCard } from './skills/nuxtjs';
import { oopCard } from './skills/oop';
import { operatingSystemsCard } from './skills/operating_systems';
import { phpCard } from './skills/php';
import { playwrightCard } from './skills/playwright';
import { postgresqlCard } from './skills/postgresql';
import { postmanCard } from './skills/postman';
import { pwaCard } from './skills/pwa';
import { pythonCard } from './skills/python';
import { rabbitmqCard } from './skills/rabbitmq';
import { reactCard } from './skills/react';
import { reactTestingLibraryCard } from './skills/react_testing_library';
import { redisCard } from './skills/redis';
import { reduxCard } from './skills/redux';
import { responsiveDesignCard } from './skills/responsive_design';
import { restApisCard } from './skills/rest_apis';
import { rxjsCard } from './skills/rxjs';
import { sassCard } from './skills/sass';
import { serverSideRenderingCard } from './skills/server_side_rendering';
import { springBootCard } from './skills/spring_boot';
import { sqlCard } from './skills/sql';
import { stateManagementCard } from './skills/state_management';
import { storybookCard } from './skills/storybook';
import { systemDesignCard } from './skills/system_design';
import { tailwindCssCard } from './skills/tailwind_css';
import { tanstackQueryCard } from './skills/tanstack_query';
import { tcpIpCard } from './skills/tcp_ip';
import { typescriptCard } from './skills/typescript';
import { unitTestingCard } from './skills/unit_testing';
import { viteCard } from './skills/vite';
import { vitestCard } from './skills/vitest';
import { vueCard } from './skills/vue';
import { webAccessibilityCard } from './skills/web_accessibility';
import { webPerformanceCard } from './skills/web_performance';
import { webVitalsCard } from './skills/web_vitals';
import { webpackCard } from './skills/webpack';
import { websocketsCard } from './skills/websockets';
import { zustandCard } from './skills/zustand';

const CARDS: SkillCard[] = [
  accessibilityCard,
  angularCard,
  apiTestingCard,
  aspnetCoreCard,
  awsCard,
  bashCard,
  bootstrapCard,
  cCard,
  ciCdCard,
  communicationSkillsCard,
  cppCard,
  csharpCard,
  cssCard,
  cypressCard,
  dbmsFundamentalsCard,
  designPatternsCard,
  djangoCard,
  dockerCard,
  dsaCard,
  expressCard,
  fastapiCard,
  figmaCard,
  firebaseCard,
  flaskCard,
  gitCard,
  githubCard,
  goCard,
  graphqlCard,
  grpcCard,
  hibernateCard,
  htmlCard,
  javaCard,
  javaBuildToolsCard,
  javascriptCard,
  jestCard,
  jqueryCard,
  junitCard,
  jwtAuthCard,
  kafkaCard,
  kubernetesCard,
  laravelCard,
  linuxCard,
  materialUiCard,
  messageQueuesCard,
  microfrontendsCard,
  microservicesCard,
  mongodbCard,
  mysqlCard,
  nestjsCard,
  nextJsCard,
  nodeJsCard,
  npmCard,
  nuxtjsCard,
  oopCard,
  operatingSystemsCard,
  phpCard,
  playwrightCard,
  postgresqlCard,
  postmanCard,
  pwaCard,
  pythonCard,
  rabbitmqCard,
  reactCard,
  reactTestingLibraryCard,
  redisCard,
  reduxCard,
  responsiveDesignCard,
  restApisCard,
  rxjsCard,
  sassCard,
  serverSideRenderingCard,
  springBootCard,
  sqlCard,
  stateManagementCard,
  storybookCard,
  systemDesignCard,
  tailwindCssCard,
  tanstackQueryCard,
  tcpIpCard,
  typescriptCard,
  unitTestingCard,
  viteCard,
  vitestCard,
  vueCard,
  webAccessibilityCard,
  webPerformanceCard,
  webVitalsCard,
  webpackCard,
  websocketsCard,
  zustandCard,
];

export const SKILL_CARDS: ReadonlyMap<string, SkillCard> = new Map(CARDS.map((c) => [c.id, c]));

export type { SkillCard } from './schema';
