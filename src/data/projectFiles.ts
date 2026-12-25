import JSZip from 'jszip';

import pomXml from '../../pom.xml?raw';
import applicationYml from '../../src/main/resources/application.yml?raw';
import applicationPostgresYml from '../../src/main/resources/application-postgres.yml?raw';
import applicationTestYml from '../../src/test/resources/application-test.yml?raw';
import appJava from '../../src/main/java/com/portal/attendance/AttendancePortalApplication.java?raw';
import propsJava from '../../src/main/java/com/portal/attendance/config/AttendancePortalProperties.java?raw';
import statusJava from '../../src/main/java/com/portal/attendance/domain/AttendanceStatus.java?raw';
import recordJava from '../../src/main/java/com/portal/attendance/domain/AttendanceRecord.java?raw';
import deptAvgJava from '../../src/main/java/com/portal/attendance/dto/DepartmentAttendanceAverage.java?raw';
import seedReqJava from '../../src/main/java/com/portal/attendance/dto/SeedRequest.java?raw';
import seedResJava from '../../src/main/java/com/portal/attendance/dto/SeedResponse.java?raw';
import recordDtoJava from '../../src/main/java/com/portal/attendance/dto/AttendanceRecordDto.java?raw';
import pageResJava from '../../src/main/java/com/portal/attendance/dto/AttendancePageResponse.java?raw';
import errResJava from '../../src/main/java/com/portal/attendance/dto/ApiErrorResponse.java?raw';
import repoJava from '../../src/main/java/com/portal/attendance/repository/AttendanceRecordRepository.java?raw';
import serviceJava from '../../src/main/java/com/portal/attendance/service/AttendanceBatchService.java?raw';
import controllerJava from '../../src/main/java/com/portal/attendance/controller/AttendanceJpaController.java?raw';
import handlerJava from '../../src/main/java/com/portal/attendance/exception/ApiExceptionHandler.java?raw';
import testJava from '../../src/test/java/com/portal/attendance/AttendanceJpaRepositoryTest.java?raw';
import ciYml from '../../.github/workflows/ci.yml?raw';
import runSh from '../../run.sh?raw';
import readmeMd from '../../README.md?raw';

export type ProjectCategory =
  | 'Build & CI'
  | 'Configuration'
  | 'Domain & Data'
  | 'Service & Web'
  | 'DTOs'
  | 'Tests & Docs';

export type CodeLanguage = 'java' | 'yaml' | 'xml' | 'bash' | 'markdown';

export interface ProjectFile {
  path: string;
  name: string;
  category: ProjectCategory;
  language: CodeLanguage;
  summary: string;
  content: string;
  executable?: boolean;
}

export const PROJECT_FILES: ProjectFile[] = [
  {
    path: 'pom.xml',
    name: 'pom.xml',
    category: 'Build & CI',
    language: 'xml',
    summary: 'Maven build for Java 21, Spring Boot 3.4.2, Data JPA, Validation, H2, and PostgreSQL driver.',
    content: pomXml,
  },
  {
    path: '.github/workflows/ci.yml',
    name: 'ci.yml',
    category: 'Build & CI',
    language: 'yaml',
    summary: 'GitHub Actions workflow triggered on every push with Temurin 21 and Maven cache.',
    content: ciYml,
  },
  {
    path: 'run.sh',
    name: 'run.sh',
    category: 'Build & CI',
    language: 'bash',
    summary: 'One-command test, package, and run script with --no-run CI support.',
    content: runSh,
    executable: true,
  },
  {
    path: 'src/main/resources/application.yml',
    name: 'application.yml',
    category: 'Configuration',
    language: 'yaml',
    summary: 'Externalized datasource, Hibernate batch size (1,000), dataset size (55,000), page/query caps, and timing budgets.',
    content: applicationYml,
  },
  {
    path: 'src/main/resources/application-postgres.yml',
    name: 'application-postgres.yml',
    category: 'Configuration',
    language: 'yaml',
    summary: 'PostgreSQL production profile requiring environment-injected credentials and reWriteBatchedInserts.',
    content: applicationPostgresYml,
  },
  {
    path: 'src/test/resources/application-test.yml',
    name: 'application-test.yml',
    category: 'Configuration',
    language: 'yaml',
    summary: 'Test profile using H2 in PostgreSQL compatibility mode with create-drop DDL.',
    content: applicationTestYml,
  },
  {
    path: 'src/main/java/com/portal/attendance/AttendancePortalApplication.java',
    name: 'AttendancePortalApplication.java',
    category: 'Configuration',
    language: 'java',
    summary: 'Spring Boot entry point enabling validated AttendancePortalProperties.',
    content: appJava,
  },
  {
    path: 'src/main/java/com/portal/attendance/config/AttendancePortalProperties.java',
    name: 'AttendancePortalProperties.java',
    category: 'Configuration',
    language: 'java',
    summary: 'Validated @ConfigurationProperties binding for attendance.portal.* settings and allow-lists.',
    content: propsJava,
  },
  {
    path: 'src/main/java/com/portal/attendance/domain/AttendanceRecord.java',
    name: 'AttendanceRecord.java',
    category: 'Domain & Data',
    language: 'java',
    summary: 'JPA entity with unique studentCode, composite/column indexes, and batch-safe SEQUENCE generator.',
    content: recordJava,
  },
  {
    path: 'src/main/java/com/portal/attendance/domain/AttendanceStatus.java',
    name: 'AttendanceStatus.java',
    category: 'Domain & Data',
    language: 'java',
    summary: 'Allow-listed attendance status enum stored as VARCHAR.',
    content: statusJava,
  },
  {
    path: 'src/main/java/com/portal/attendance/repository/AttendanceRecordRepository.java',
    name: 'AttendanceRecordRepository.java',
    category: 'Domain & Data',
    language: 'java',
    summary: 'Custom parameterized JPQL searchRecords and averageAttendanceByDepartment queries.',
    content: repoJava,
  },
  {
    path: 'src/main/java/com/portal/attendance/service/AttendanceBatchService.java',
    name: 'AttendanceBatchService.java',
    category: 'Service & Web',
    language: 'java',
    summary: 'Batch-seed with flush/clear cycles, nanoTime timing, control-char stripping, allow-lists, and clamping.',
    content: serviceJava,
  },
  {
    path: 'src/main/java/com/portal/attendance/controller/AttendanceJpaController.java',
    name: 'AttendanceJpaController.java',
    category: 'Service & Web',
    language: 'java',
    summary: 'REST controller exposing POST /seed and GET /attendance with Jakarta Bean Validation.',
    content: controllerJava,
  },
  {
    path: 'src/main/java/com/portal/attendance/exception/ApiExceptionHandler.java',
    name: 'ApiExceptionHandler.java',
    category: 'Service & Web',
    language: 'java',
    summary: 'Global @RestControllerAdvice returning structured, non-leaking JSON error payloads.',
    content: handlerJava,
  },
  {
    path: 'src/main/java/com/portal/attendance/dto/DepartmentAttendanceAverage.java',
    name: 'DepartmentAttendanceAverage.java',
    category: 'DTOs',
    language: 'java',
    summary: 'JPQL constructor projection record for department-level averages.',
    content: deptAvgJava,
  },
  {
    path: 'src/main/java/com/portal/attendance/dto/SeedRequest.java',
    name: 'SeedRequest.java',
    category: 'DTOs',
    language: 'java',
    summary: 'Validated request body for POST /api/v1/jpa/attendance/seed.',
    content: seedReqJava,
  },
  {
    path: 'src/main/java/com/portal/attendance/dto/SeedResponse.java',
    name: 'SeedResponse.java',
    category: 'DTOs',
    language: 'java',
    summary: 'Response payload containing flushCycles, seedMs, budget check, and department averages.',
    content: seedResJava,
  },
  {
    path: 'src/main/java/com/portal/attendance/dto/AttendanceRecordDto.java',
    name: 'AttendanceRecordDto.java',
    category: 'DTOs',
    language: 'java',
    summary: 'API response DTO decoupled from the Hibernate entity.',
    content: recordDtoJava,
  },
  {
    path: 'src/main/java/com/portal/attendance/dto/AttendancePageResponse.java',
    name: 'AttendancePageResponse.java',
    category: 'DTOs',
    language: 'java',
    summary: 'Paginated search response with clamping flags, normalized filters, and queryMs timing.',
    content: pageResJava,
  },
  {
    path: 'src/main/java/com/portal/attendance/dto/ApiErrorResponse.java',
    name: 'ApiErrorResponse.java',
    category: 'DTOs',
    language: 'java',
    summary: 'Structured error envelope returned across validation and constraint failures.',
    content: errResJava,
  },
  {
    path: 'src/test/java/com/portal/attendance/AttendanceJpaRepositoryTest.java',
    name: 'AttendanceJpaRepositoryTest.java',
    category: 'Tests & Docs',
    language: 'java',
    summary: 'JUnit 5 edge-case, uniqueness, sanitization, validation, and 55k timing-budget test suite.',
    content: testJava,
  },
  {
    path: 'README.md',
    name: 'README.md',
    category: 'Tests & Docs',
    language: 'markdown',
    summary: 'Design notes, timing-budget table, security audit, and architectural trade-offs report.',
    content: readmeMd,
  },
];

export async function downloadProjectZip(): Promise<void> {
  const zip = new JSZip();
  const rootFolder = zip.folder('student-attendance-jpa');
  if (!rootFolder) return;

  for (const file of PROJECT_FILES) {
    rootFolder.file(file.path, file.content, {
      unixPermissions: file.executable ? '755' : '644',
    });
  }

  const blob = await zip.generateAsync({
    type: 'blob',
    platform: 'UNIX',
  });

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'student-attendance-jpa.zip';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function downloadSingleFile(file: ProjectFile): void {
  const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = file.name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
