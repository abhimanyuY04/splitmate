FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /app
COPY . .
RUN mvn clean package -DskipTests

FROM eclipse-temurin:17-jre
COPY --from=build /app/target/splitmate-1.0.0.jar app.jar
ENTRYPOINT ["java","-jar","/app.jar"]
