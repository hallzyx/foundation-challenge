# Solución al Error de Deployment de Stylus Contract

## Problema Inicial

Al ejecutar el script `./run-sepolia-deploy.sh`, el deployment del contrato Stylus en Arbitrum Sepolia fallaba con el siguiente error:

```bash
Error: Contract deployment failed
Deploy output: error: missing Stylus.toml
```

## Contexto

- **Versión de cargo-stylus**: 0.10.0
- **Red de destino**: Arbitrum Sepolia
- **Fecha**: Enero 2026

## Análisis del Problema

### Error #1: Archivo Stylus.toml faltante

La versión 0.10.0 de cargo-stylus introdujo un nuevo requisito no documentado: la presencia obligatoria de un archivo `Stylus.toml` en el directorio raíz del proyecto. Esto difiere de versiones anteriores que no requerían este archivo.

### Error #2: Estructura incorrecta del Stylus.toml

Al crear inicialmente el archivo `Stylus.toml`, se encontraron varios errores de formato:

1. **Falta del campo `workspace`**:
   ```
   error: missing field `workspace`
   ```

2. **Falta del campo `networks`**:
   ```
   error: missing field `networks`
   ```

3. **Uso de `rpc` en lugar de `endpoint`**:
   ```
   error: missing field `endpoint`
   ```

### Error #3: Problema con el manejo de errores en el script

El script original tenía un bug en la captura de errores:

```bash
deploy_output=$(cargo stylus deploy ... 2>&1) || true
if [[ $? -ne 0 ]]; then  # Este $? siempre es 0 debido a '|| true'
```

### Error #4: Max fee per gas insuficiente

Una vez solucionados los errores anteriores, apareció un error de gas fee:

```
error: rpc error: max fee per gas less than block base fee: 
  maxFeePerGas: 20004000 baseFee: 20046000
```

## Solución Implementada

### 1. Creación del archivo Stylus.toml

Se creó el archivo `Stylus.toml` con la siguiente estructura:

```toml
[workspace]
# Stylus workspace configuration

[workspace.networks.sepolia]
endpoint = "https://sepolia-rollup.arbitrum.io/rpc"

[workspace.networks.localhost]
endpoint = "http://localhost:8547"
```

**Puntos clave:**
- Se usa la sección `[workspace]` como contenedor principal
- Cada red se define como `[workspace.networks.<nombre>]`
- El campo `endpoint` (no `rpc`) especifica la URL del RPC

### 2. Corrección del script run-sepolia-deploy.sh

Se realizaron los siguientes cambios en el script:

#### a) Corrección del manejo de errores:

```bash
# ANTES (incorrecto):
deploy_output=$(cargo stylus deploy ... 2>&1) || true
if [[ $? -ne 0 ]]; then

# DESPUÉS (correcto):
set +e  # Temporalmente deshabilitar exit on error
deploy_output=$(cargo stylus deploy ... 2>&1)
deploy_exit_code=$?
set -e  # Re-habilitar exit on error

if [[ $deploy_exit_code -ne 0 ]]; then
```

#### b) Compilación automática antes del deploy:

```bash
echo "Building and compiling the Stylus contract..."
cargo build --release --target wasm32-unknown-unknown
```

#### c) Ajuste del max fee per gas:

```bash
cargo stylus deploy \
  -e "${SEPOLIA_RPC_URL}" \
  --private-key "${PRIVATE_KEY}" \
  --no-verify \
  --max-fee-per-gas-gwei 1
```

## Resultado

El deployment se completó exitosamente:

```
✅ Stylus contract deployed successfully!
✅ Transaction hash: 0xbbabb4a3104f6f34864744cdd736a62ebfe2fcee8a636816a80499c40d387a65
✅ Contract address: 0x4424d49ed6d3748980fffb0ba0b2a4e92db4ed05
✅ Deployment completed successfully on Arbitrum Sepolia!
```

## Archivos Modificados

1. **Stylus.toml** (nuevo):
   - Archivo de configuración requerido por cargo-stylus 0.10.0
   - Define workspace y networks

2. **run-sepolia-deploy.sh** (modificado):
   - Corrección del manejo de errores
   - Compilación automática del contrato
   - Ajuste del max-fee-per-gas-gwei

## Lecciones Aprendidas

1. **Versionado de herramientas**: Las nuevas versiones pueden introducir requisitos no documentados o mal documentados.

2. **Formato TOML**: La estructura de archivos TOML debe ser precisa; pequeños cambios en la sintaxis pueden causar errores de parsing.

3. **Manejo de errores en Bash**: El uso de `|| true` invalida la captura del código de salida real de un comando.

4. **Gas fees dinámicos**: En redes congestionadas, los gas fees pueden variar rápidamente; es importante permitir márgenes o actualizaciones dinámicas.

## Verificación del Deployment

Para verificar el contrato desplegado:

```bash
# En Arbiscan Sepolia
https://sepolia.arbiscan.io/address/0x4424d49ed6d3748980fffb0ba0b2a4e92db4ed05

# O usando cargo stylus check
cargo stylus check \
  --endpoint="https://sepolia-rollup.arbitrum.io/rpc" \
  --contract-address=0x4424d49ed6d3748980fffb0ba0b2a4e92db4ed05
```

## Referencias

- [Cargo Stylus GitHub](https://github.com/OffchainLabs/cargo-stylus)
- [Arbitrum Stylus Documentation](https://docs.arbitrum.io/stylus)
- [Arbitrum Sepolia RPC](https://sepolia-rollup.arbitrum.io/rpc)
