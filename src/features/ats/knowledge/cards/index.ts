// One card per skill. Add a file in skills/, then list it here; tests/ats/v6/skillCards.test.ts checks every card.
import type { SkillCard } from './schema';
import { apiTestingCard } from './skills/api_testing';
import { aspnetCoreCard } from './skills/aspnet_core';
import { awsCard } from './skills/aws';
import { bashCard } from './skills/bash';
import { cCard } from './skills/c';
import { ciCdCard } from './skills/ci_cd';
import { communicationSkillsCard } from './skills/communication_skills';
import { cppCard } from './skills/cpp';
import { csharpCard } from './skills/csharp';
import { dbmsFundamentalsCard } from './skills/dbms_fundamentals';
import { designPatternsCard } from './skills/design_patterns';
import { djangoCard } from './skills/django';
import { dockerCard } from './skills/docker';
import { dsaCard } from './skills/dsa';
import { expressCard } from './skills/express';
import { fastapiCard } from './skills/fastapi';
import { flaskCard } from './skills/flask';
import { gitCard } from './skills/git';
import { githubCard } from './skills/github';
import { goCard } from './skills/go';
import { graphqlCard } from './skills/graphql';
import { grpcCard } from './skills/grpc';
import { hibernateCard } from './skills/hibernate';
import { javaCard } from './skills/java';
import { javaBuildToolsCard } from './skills/java_build_tools';
import { javascriptCard } from './skills/javascript';
import { junitCard } from './skills/junit';
import { jwtAuthCard } from './skills/jwt_auth';
import { kafkaCard } from './skills/kafka';
import { kubernetesCard } from './skills/kubernetes';
import { laravelCard } from './skills/laravel';
import { linuxCard } from './skills/linux';
import { messageQueuesCard } from './skills/message_queues';
import { microservicesCard } from './skills/microservices';
import { mongodbCard } from './skills/mongodb';
import { mysqlCard } from './skills/mysql';
import { nestjsCard } from './skills/nestjs';
import { nodeJsCard } from './skills/node_js';
import { oopCard } from './skills/oop';
import { operatingSystemsCard } from './skills/operating_systems';
import { phpCard } from './skills/php';
import { postgresqlCard } from './skills/postgresql';
import { postmanCard } from './skills/postman';
import { pythonCard } from './skills/python';
import { rabbitmqCard } from './skills/rabbitmq';
import { redisCard } from './skills/redis';
import { restApisCard } from './skills/rest_apis';
import { springBootCard } from './skills/spring_boot';
import { sqlCard } from './skills/sql';
import { systemDesignCard } from './skills/system_design';
import { tcpIpCard } from './skills/tcp_ip';
import { typescriptCard } from './skills/typescript';
import { unitTestingCard } from './skills/unit_testing';

const CARDS: SkillCard[] = [
  apiTestingCard,
  aspnetCoreCard,
  awsCard,
  bashCard,
  cCard,
  ciCdCard,
  communicationSkillsCard,
  cppCard,
  csharpCard,
  dbmsFundamentalsCard,
  designPatternsCard,
  djangoCard,
  dockerCard,
  dsaCard,
  expressCard,
  fastapiCard,
  flaskCard,
  gitCard,
  githubCard,
  goCard,
  graphqlCard,
  grpcCard,
  hibernateCard,
  javaCard,
  javaBuildToolsCard,
  javascriptCard,
  junitCard,
  jwtAuthCard,
  kafkaCard,
  kubernetesCard,
  laravelCard,
  linuxCard,
  messageQueuesCard,
  microservicesCard,
  mongodbCard,
  mysqlCard,
  nestjsCard,
  nodeJsCard,
  oopCard,
  operatingSystemsCard,
  phpCard,
  postgresqlCard,
  postmanCard,
  pythonCard,
  rabbitmqCard,
  redisCard,
  restApisCard,
  springBootCard,
  sqlCard,
  systemDesignCard,
  tcpIpCard,
  typescriptCard,
  unitTestingCard,
];

export const SKILL_CARDS: ReadonlyMap<string, SkillCard> = new Map(CARDS.map((c) => [c.id, c]));

export type { SkillCard } from './schema';
