# ---- Build stage: full SDK, compiles the app ----
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# 1) Copy ONLY the project files and restore packages. Docker caches each
#    step, so this slow download step is reused until a .csproj changes,
#    instead of re-running on every code edit.
COPY src/MaintenancePortal.Api/MaintenancePortal.Api.csproj src/MaintenancePortal.Api/
COPY src/MaintenancePortal.Core/MaintenancePortal.Core.csproj src/MaintenancePortal.Core/
COPY src/MaintenancePortal.Infrastructure/MaintenancePortal.Infrastructure.csproj src/MaintenancePortal.Infrastructure/
RUN dotnet restore src/MaintenancePortal.Api/MaintenancePortal.Api.csproj

# 2) Now copy the source and publish (no second restore needed).
COPY src/ src/
RUN dotnet publish src/MaintenancePortal.Api/MaintenancePortal.Api.csproj \
    -c Release -o /app/out --no-restore

# ---- Runtime stage: slim image, only the compiled app ----
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=build /app/out .

# Don't run as root. Microsoft's images include an unprivileged "app" user.
USER $APP_UID

EXPOSE 8080

# Shell form on purpose: ${PORT:-8080} is read when the container STARTS, so
# Render's real $PORT is used. (A Dockerfile ENV line is evaluated at BUILD
# time, when PORT doesn't exist yet.) `exec` makes dotnet the main process so
# it receives shutdown signals properly.
ENTRYPOINT ["sh", "-c", "ASPNETCORE_URLS=http://+:${PORT:-8080} exec dotnet MaintenancePortal.Api.dll"]
