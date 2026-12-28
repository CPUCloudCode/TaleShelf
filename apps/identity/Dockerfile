FROM quay.io/keycloak/keycloak:26.8.4-2@sha256:d6fa62cdbf02f731d58ecc23d26dc90d3696a7bd839d6452189ad19b454bb165 AS keycloak
# Small own step that keeps external sign-ins signed in; compiled against this Keycloak's classes.
FROM eclipse-temurin:25-jdk-alpine@sha256:22edbb1021420ae6e248519d1af07577742314d67d4c60fcbb2e285b7e47fa78 AS providers
COPY --from=keycloak /opt/keycloak/lib/lib/main/ /classpath/
COPY apps/identity/providers/ /src/
RUN javac --release 21 -proc:none -cp '/classpath/*' -d /classes $(find /src/src -name '*.java') \
  && cp -r /src/resources/. /classes/ && jar --create --file /taleshelf-identity.jar -C /classes .
FROM keycloak AS builder
ENV KC_HEALTH_ENABLED=true KC_DB=postgres
COPY --from=providers --chown=1000:0 /taleshelf-identity.jar /opt/keycloak/providers/taleshelf-identity.jar
RUN JAVA_OPTS_KC_HEAP='-Xms64m -Xmx512m' /opt/keycloak/bin/kc.sh build
FROM quay.io/keycloak/keycloak:26.8.4-2@sha256:d6fa62cdbf02f731d58ecc23d26dc90d3696a7bd839d6452189ad19b454bb165
COPY --from=builder /opt/keycloak/ /opt/keycloak/
COPY apps/identity/themes/ /opt/keycloak/themes/
ENTRYPOINT ["/opt/keycloak/bin/kc.sh"]
