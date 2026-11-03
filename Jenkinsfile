// Pipeline de integración y entrega continua de ControlTSR.
//
// Jenkins corre en Docker (docker compose --profile calidad up -d, ver
// jenkins/) y usa el Docker del equipo por el socket. Los contenedores de
// apoyo (k6, sonar-scanner) ven el código con --volumes-from del propio
// Jenkins y se conectan a la red del stack para llegar a panel y sonarqube.
// Credenciales: "sonar-token" y "controltsr-env" (.env.local del panel);
// servidor SonarQube "sonarqube". Todo se crea solo con jenkins/casc.yaml.
pipeline {
  agent any
  parameters {
    booleanParam(name: 'FLUTTER', defaultValue: true,
      description: 'Analizar y probar la app móvil (descarga la imagen de Flutter, ~3 GB).')
    booleanParam(name: 'DESPLEGAR', defaultValue: true,
      description: 'Reconstruir y levantar panel + nginx. Solo en el agente del servidor de producción.')
  }
  options {
    timestamps()
    timeout(time: 60, unit: 'MINUTES')
    disableConcurrentBuilds()
  }
  environment {
    COMPOSE_PROJECT_NAME = 'controltsr_repo'
    RED_DOCKER = 'controltsr_repo_default'
  }

  stages {
    stage('Calidad del panel (Next.js)') {
      agent { docker { image 'node:22-alpine'; reuseNode true } }
      steps {
        dir('panel_web') {
          sh 'npm ci --no-audit --no-fund'
          sh 'npx tsc --noEmit'
          sh 'npx eslint .'
        }
      }
    }

    stage('Calidad del servicio de reportes (Python)') {
      agent { docker { image 'python:3.11-slim'; reuseNode true } }
      steps {
        dir('reportes') {
          sh 'pip install --quiet --root-user-action=ignore -r requirements.txt'
          sh 'python -m compileall -q servicio_reportes.py lotes.py conformidades'
        }
      }
    }

    stage('Calidad de la app móvil (Flutter)') {
      when { beforeAgent true; expression { params.FLUTTER } }
      agent { docker { image 'ghcr.io/cirruslabs/flutter:stable'; reuseNode true } }
      steps {
        dir('movil') {
          sh 'flutter pub get'
          sh 'flutter analyze'
          sh 'flutter test'
        }
      }
    }

    stage('Análisis SonarQube') {
      steps {
        withSonarQubeEnv('sonarqube') {
          sh '''
            docker run --rm -u 0 --network "$RED_DOCKER" --volumes-from "$(hostname)" -w "$WORKSPACE" \
              -e SONAR_HOST_URL="$SONAR_HOST_URL" -e SONAR_TOKEN="$SONAR_AUTH_TOKEN" \
              sonarsource/sonar-scanner-cli -Dsonar.projectBaseDir="$WORKSPACE" \
              -Dsonar.working.directory="$WORKSPACE/.scannerwork"
          '''
        }
      }
    }

    stage('Quality Gate') {
      steps {
        timeout(time: 10, unit: 'MINUTES') {
          waitForQualityGate abortPipeline: true
        }
      }
    }

    stage('Construir y desplegar (Docker + nginx)') {
      when { beforeAgent true; expression { params.DESPLEGAR } }
      steps {
        withCredentials([file(credentialsId: 'controltsr-env', variable: 'ENV_LOCAL')]) {
          sh 'cp "$ENV_LOCAL" panel_web/.env.local'
          sh 'docker compose --profile panel up -d --build'
          sh 'for i in $(seq 1 30); do curl -fs http://localhost/login > /dev/null && exit 0; sleep 5; done; exit 1'
        }
      }
    }

    stage('Prueba de carga (k6)') {
      steps {
        // Umbral de tiempos superado → build inestable (aviso), sin cortar la auditoría.
        catchError(buildResult: 'UNSTABLE', stageResult: 'UNSTABLE') {
          sh '''
            docker run --rm -u 0 --network "$RED_DOCKER" --volumes-from "$(hostname)" \
              -e BASE_URL=http://panel:3000 grafana/k6 run \
              --summary-export="$WORKSPACE/pruebas/k6/resumen.json" "$WORKSPACE/pruebas/k6/carga.js"
          '''
        }
      }
      post {
        always { archiveArtifacts artifacts: 'pruebas/k6/resumen.json', allowEmptyArchive: true }
      }
    }

    stage('Auditoría de seguridad') {
      agent { docker { image 'python:3.11-slim'; reuseNode true; args "--network ${RED_DOCKER}" } }
      steps {
        withCredentials([file(credentialsId: 'controltsr-env', variable: 'ENV_LOCAL')]) {
          sh 'cp "$ENV_LOCAL" panel_web/.env.local'
          sh 'pip install --quiet --root-user-action=ignore requests && python scripts/auditoria_seguridad.py --panel http://panel:3000'
        }
      }
    }
  }

  post {
    always {
      sh 'rm -f panel_web/.env.local'
    }
  }
}
