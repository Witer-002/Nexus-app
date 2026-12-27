/* ============================================================
   Herramienta · Catálogo de comandos de Linux (solo consulta)
   No ejecuta nada: muestra referencia, ejemplos, parámetros y
   permite copiar, buscar, filtrar y guardar favoritos.
   ============================================================ */
(function (Nexus) {
  'use strict';
  const { escapeHtml, normalizeText } = Nexus.utils;

  const CATEGORIES = [
    { id: 'archivos', label: 'Archivos y directorios', icon: 'folder', desc: 'Explorar, organizar y empaquetar archivos.' },
    { id: 'usuarios', label: 'Usuarios y permisos', icon: 'users', desc: 'Cuentas, grupos, privilegios y control de acceso.' },
    { id: 'procesos', label: 'Procesos', icon: 'activity', desc: 'Supervisar, buscar y controlar programas en ejecución.' },
    { id: 'redes', label: 'Redes', icon: 'network', desc: 'Diagnóstico de red, conexiones remotas y descargas.' },
    { id: 'paquetes', label: 'Paquetes', icon: 'package', desc: 'Instalar y actualizar software en distintas distribuciones.' },
    { id: 'servicios', label: 'Servicios', icon: 'settings-2', desc: 'Gestionar daemons, arranque y registros con systemd.' },
    { id: 'admin', label: 'Administración del sistema', icon: 'shield', desc: 'Información del equipo, discos, memoria y tareas programadas.' },
  ];
  const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map((cat) => [cat.id, cat]));

  const COMMANDS = [
    /* ---------- Archivos y directorios ---------- */
    {
      id: 'ls', name: 'ls', category: 'archivos',
      desc: 'Lista el contenido de un directorio con detalles opcionales de tamaño, permisos y fechas.',
      syntax: 'ls [opciones] [ruta]', example: 'ls -lah /var/log',
      params: [['-l', 'Formato largo: permisos, propietario, tamaño y fecha.'], ['-a', 'Incluye archivos ocultos (los que empiezan por punto).'], ['-h', 'Muestra los tamaños en formato legible (K, M, G).'], ['ruta', 'Directorio o archivo que se quiere listar; por defecto, el actual.']],
    },
    {
      id: 'cd', name: 'cd', category: 'archivos',
      desc: 'Cambia el directorio de trabajo de la sesión actual de la terminal.',
      syntax: 'cd [ruta]', example: 'cd ~/proyectos/nexus',
      params: [['ruta', 'Directorio destino. Sin ruta vuelve al directorio personal.'], ['..', 'Sube un nivel en el árbol de directorios.'], ['-', 'Vuelve al directorio en el que estabas antes.']],
    },
    {
      id: 'pwd', name: 'pwd', category: 'archivos',
      desc: 'Muestra la ruta absoluta del directorio de trabajo actual.',
      syntax: 'pwd', example: 'pwd',
      params: [['-P', 'Muestra la ruta física real, resolviendo los enlaces simbólicos.'], ['-L', 'Muestra la ruta lógica, conservando los enlaces simbólicos (opción por defecto).']],
    },
    {
      id: 'mkdir', name: 'mkdir', category: 'archivos',
      desc: 'Crea uno o varios directorios nuevos.',
      syntax: 'mkdir [opciones] directorio…', example: 'mkdir -p ~/proyectos/api/src',
      params: [['-p', 'Crea los directorios intermedios necesarios y no da error si ya existe.'], ['-v', 'Muestra un mensaje por cada directorio creado.'], ['directorio', 'Nombre o ruta del directorio que se va a crear.']],
    },
    {
      id: 'cp', name: 'cp', category: 'archivos',
      desc: 'Copia archivos o directorios desde un origen hasta un destino.',
      syntax: 'cp [opciones] origen destino', example: 'cp -r ./plantilla ./proyecto-nuevo',
      params: [['-r', 'Copia directorios de forma recursiva.'], ['-i', 'Pide confirmación antes de sobrescribir un archivo existente.'], ['-u', 'Copia solo si el origen es más reciente o no existe en destino.'], ['-v', 'Muestra cada archivo copiado.']],
    },
    {
      id: 'mv', name: 'mv', category: 'archivos',
      desc: 'Mueve archivos o directorios y también se usa para renombrarlos.',
      syntax: 'mv [opciones] origen destino', example: 'mv informe-final.pdf ~/documentos/',
      params: [['-i', 'Pide confirmación antes de sobrescribir.'], ['-n', 'No sobrescribe archivos existentes.'], ['-v', 'Muestra cada movimiento realizado.']],
    },
    {
      id: 'rm', name: 'rm', category: 'archivos',
      desc: 'Elimina archivos o directorios. Lo borrado no pasa por la papelera.',
      syntax: 'rm [opciones] archivo…', example: 'rm -rf ./dist',
      params: [['-r', 'Elimina directorios y todo su contenido de forma recursiva.'], ['-f', 'Fuerza el borrado sin pedir confirmación.'], ['-i', 'Pregunta antes de cada eliminación.'], ['-v', 'Muestra lo que se va eliminando.']],
      note: 'Precaución: `rm -rf` no se puede deshacer desde la terminal. Revisa dos veces la ruta antes de ejecutarlo.',
    },
    {
      id: 'find', name: 'find', category: 'archivos',
      desc: 'Busca archivos y directorios recorriendo un árbol según nombre, tipo, tamaño o fecha.',
      syntax: 'find [ruta] [expresión]', example: 'find . -type f -name "*.log" -mtime -7',
      params: [['-type f', 'Solo archivos regulares; con d, solo directorios.'], ['-name', 'Coincidencia por nombre con comodines (* y ?).'], ['-mtime -7', 'Archivos modificados en los últimos 7 días.'], ['-exec', 'Ejecuta un comando sobre cada resultado; la orden termina con \\;']],
    },
    {
      id: 'grep', name: 'grep', category: 'archivos',
      desc: 'Busca líneas que coinciden con un patrón dentro de archivos o de la entrada estándar.',
      syntax: 'grep [opciones] patrón [archivo…]', example: 'grep -rin "timeout" config/',
      params: [['-i', 'Ignora mayúsculas y minúsculas.'], ['-r', 'Recorre directorios de forma recursiva.'], ['-n', 'Muestra el número de línea de cada coincidencia.'], ['-v', 'Invierte la búsqueda: muestra las líneas que no coinciden.']],
    },
    {
      id: 'tar', name: 'tar', category: 'archivos',
      desc: 'Empaqueta archivos en un único .tar y, con las opciones adecuadas, los comprime o extrae.',
      syntax: 'tar [opciones] archivo.tar [archivos…]', example: 'tar -czvf backup.tar.gz ./documentos',
      params: [['-c', 'Crea un archivo nuevo.'], ['-x', 'Extrae el contenido de un archivo existente.'], ['-z', 'Comprime o descomprime con gzip.'], ['-v', 'Muestra los archivos procesados.'], ['-f', 'Indica el nombre del archivo tar; debe ir justo antes de él.']],
      note: 'Para extraer: `tar -xzvf backup.tar.gz -C /ruta/destino`.',
    },

    /* ---------- Usuarios y permisos ---------- */
    {
      id: 'chmod', name: 'chmod', category: 'usuarios',
      desc: 'Cambia los permisos de lectura, escritura y ejecución de archivos y directorios.',
      syntax: 'chmod [opciones] modo archivo…', example: 'chmod 640 ~/.ssh/config',
      params: [['u/g/o/a', 'Propietario, grupo, otros o todos.'], ['+ - =', 'Añadir, quitar o asignar permisos.'], ['r w x', 'Lectura (4), escritura (2) y ejecución (1).'], ['-R', 'Aplica el cambio de forma recursiva.']],
      note: 'Ejemplo numérico: 640 significa propietario lee y escribe (6), grupo solo lee (4) y otros no tienen acceso (0).',
    },
    {
      id: 'chown', name: 'chown', category: 'usuarios',
      desc: 'Cambia el propietario y, opcionalmente, el grupo de archivos y directorios.',
      syntax: 'chown [opciones] usuario[:grupo] archivo…', example: 'sudo chown -R www-data:www-data /var/www/mi-web',
      params: [['usuario', 'Nuevo propietario.'], ['usuario:grupo', 'Cambia propietario y grupo a la vez.'], ['-R', 'Aplica el cambio de forma recursiva.'], ['--reference', 'Copia propietario y grupo de otro archivo de referencia.']],
    },
    {
      id: 'chgrp', name: 'chgrp', category: 'usuarios',
      desc: 'Cambia solo el grupo propietario de archivos y directorios.',
      syntax: 'chgrp [opciones] grupo archivo…', example: 'sudo chgrp -R desarrolladores ./repos',
      params: [['grupo', 'Nombre o GID del grupo destino.'], ['-R', 'Aplica el cambio de forma recursiva.'], ['-v', 'Muestra cada cambio realizado.']],
    },
    {
      id: 'useradd', name: 'useradd', category: 'usuarios',
      desc: 'Crea una cuenta de usuario nueva en el sistema.',
      syntax: 'sudo useradd [opciones] usuario', example: 'sudo useradd -m -s /bin/bash -G sudo ana',
      params: [['-m', 'Crea el directorio personal del usuario.'], ['-s', 'Shell de inicio de sesión (por ejemplo /bin/bash).'], ['-G', 'Grupos adicionales separados por comas.'], ['-c', 'Comentario o nombre completo del usuario.']],
      note: 'En Debian/Ubuntu suele ser más cómodo `adduser`, que guía el proceso y permite fijar la contraseña.',
    },
    {
      id: 'passwd', name: 'passwd', category: 'usuarios',
      desc: 'Establece o cambia la contraseña de un usuario.',
      syntax: 'passwd [opciones] [usuario]', example: 'sudo passwd ana',
      params: [['usuario', 'Usuario cuya contraseña se cambia; requiere sudo si no eres tú.'], ['-l', 'Bloquea la cuenta (lock).'], ['-u', 'Desbloquea la cuenta.'], ['-S', 'Muestra el estado de la contraseña.']],
    },
    {
      id: 'groups', name: 'groups', category: 'usuarios',
      desc: 'Muestra los grupos a los que pertenece el usuario actual o los indicados.',
      syntax: 'groups [usuario…]', example: 'groups ana',
      params: [['usuario', 'Uno o más nombres de usuario que consultar.']],
      note: 'El usuario root pertenece a todos los grupos del sistema.',
    },
    {
      id: 'sudo', name: 'sudo', category: 'usuarios',
      desc: 'Ejecuta una orden con los privilegios de otro usuario, por defecto root.',
      syntax: 'sudo [opciones] comando', example: 'sudo apt update',
      params: [['-u usuario', 'Ejecuta el comando como el usuario indicado.'], ['-i', 'Abre una shell de inicio de sesión como root.'], ['-l', 'Lista los comandos permitidos para el usuario actual.'], ['-k', 'Invalida la caché de credenciales de sudo.']],
      note: 'Los permisos se configuran en /etc/sudoers mediante `visudo`; no edites ese archivo directamente.',
    },

    /* ---------- Procesos ---------- */
    {
      id: 'ps', name: 'ps', category: 'procesos',
      desc: 'Hace una fotografía instantánea de los procesos en ejecución.',
      syntax: 'ps [opciones]', example: 'ps aux | grep nginx',
      params: [['aux', 'Todos los procesos de todos los usuarios con detalle estilo BSD.'], ['-ef', 'Formato estándar POSIX con todos los procesos.'], ['--forest', 'Dibuja el árbol de procesos padre-hijo.'], ['-p PID', 'Filtra por un identificador de proceso concreto.']],
    },
    {
      id: 'top', name: 'top', category: 'procesos',
      desc: 'Muestra en tiempo real los procesos, el uso de CPU y memoria, y la carga del sistema.',
      syntax: 'top [opciones]', example: 'top -o %MEM',
      params: [['-o campo', 'Ordena por el campo indicado (por ejemplo %CPU o %MEM).'], ['-p PID', 'Supervisa solo los procesos indicados.'], ['-d segundos', 'Intervalo de actualización.'], ['M', 'Dentro de top: ordenar por memoria.']],
      note: 'Pulsa `q` para salir; `k` permite enviar una señal a un proceso desde la propia interfaz.',
    },
    {
      id: 'pgrep', name: 'pgrep', category: 'procesos',
      desc: 'Busca procesos por nombre u otras propiedades y muestra sus PID.',
      syntax: 'pgrep [opciones] patrón', example: 'pgrep -af python',
      params: [['-a', 'Muestra también la línea de comandos completa.'], ['-f', 'Coincide con la línea de comandos completa, no solo con el nombre.'], ['-u usuario', 'Filtra por usuario propietario.'], ['-l', 'Muestra el nombre del proceso junto al PID.']],
    },
    {
      id: 'kill', name: 'kill', category: 'procesos',
      desc: 'Envía una señal a un proceso a partir de su PID.',
      syntax: 'kill [-señal] PID', example: 'kill -15 4821',
      params: [['-15 (TERM)', 'Pide al proceso que termine de forma ordenada; es la señal por defecto.'], ['-9 (KILL)', 'Fuerza la finalización inmediata; puede dejar datos sin guardar.'], ['-l', 'Lista los nombres de las señales disponibles.'], ['PID', 'Identificador del proceso, obtenido con ps, top o pgrep.']],
    },
    {
      id: 'pkill', name: 'pkill', category: 'procesos',
      desc: 'Envía una señal a los procesos cuyo nombre o atributos coinciden con un patrón.',
      syntax: 'pkill [opciones] patrón', example: 'pkill -f "node servidor.js"',
      params: [['-f', 'Coincide con la línea de comandos completa.'], ['-u usuario', 'Limita la búsqueda a los procesos de ese usuario.'], ['-señal', 'Señal a enviar; por ejemplo -TERM o -KILL.'], ['-n', 'Afecta solo al proceso más reciente que coincide.']],
      note: 'Prueba primero con `pgrep` para comprobar qué procesos coinciden antes de enviar la señal.',
    },
    {
      id: 'jobs', name: 'jobs', category: 'procesos',
      desc: 'Lista los trabajos lanzados desde la shell actual y su estado.',
      syntax: 'jobs [opciones]', example: 'jobs -l',
      params: [['-l', 'Incluye el PID además del número de trabajo.'], ['-r', 'Muestra solo los trabajos en ejecución.'], ['-s', 'Muestra solo los trabajos detenidos.']],
      note: 'Usa `fg %1` para traer un trabajo al primer plano y `bg %1` para reanudarlo en segundo plano.',
    },
    {
      id: 'nice', name: 'nice', category: 'procesos',
      desc: 'Ejecuta un comando con una prioridad de planificación distinta.',
      syntax: 'nice -n prioridad comando', example: 'nice -n 10 ./renderizado.sh',
      params: [['-n valor', 'Ajuste de prioridad entre -20 (máxima) y 19 (mínima); por defecto 10.'], ['renice', 'Comando relacionado para cambiar la prioridad de un proceso ya en ejecución.']],
      note: 'Solo root puede reducir el valor por debajo de 0 para aumentar la prioridad.',
    },

    /* ---------- Redes ---------- */
    {
      id: 'ip', name: 'ip', category: 'redes',
      desc: 'Muestra y configura direcciones, rutas y dispositivos de red. Sustituye a ifconfig y route.',
      syntax: 'ip [objeto] [comando]', example: 'ip -br addr show',
      params: [['addr', 'Direcciones IP de las interfaces (abreviatura de address).'], ['link', 'Estado y configuración de las interfaces de red.'], ['route', 'Tabla de rutas del sistema.'], ['-br', 'Salida abreviada y más legible.'], ['-4 / -6', 'Filtra por IPv4 o IPv6.']],
    },
    {
      id: 'ping', name: 'ping', category: 'redes',
      desc: 'Comprueba si un host es alcanzable y mide el tiempo de ida y vuelta de los paquetes ICMP.',
      syntax: 'ping [opciones] destino', example: 'ping -c 4 1.1.1.1',
      params: [['-c N', 'Envía solo N paquetes y termina.'], ['-i segundos', 'Intervalo entre paquetes.'], ['-W segundos', 'Tiempo máximo de espera por respuesta.'], ['destino', 'Nombre de host o dirección IP.']],
      note: 'Algunos servidores bloquean ICMP: que no responda a ping no siempre significa que esté caído.',
    },
    {
      id: 'ss', name: 'ss', category: 'redes',
      desc: 'Muestra sockets y conexiones de red abiertas; es el reemplazo moderno de netstat.',
      syntax: 'ss [opciones] [filtro]', example: 'sudo ss -tulpn',
      params: [['-t', 'Sockets TCP.'], ['-u', 'Sockets UDP.'], ['-l', 'Solo sockets a la escucha.'], ['-p', 'Muestra el proceso que usa cada socket (requiere privilegios).'], ['-n', 'No resuelve nombres ni puertos.']],
    },
    {
      id: 'curl', name: 'curl', category: 'redes',
      desc: 'Transfiere datos desde o hacia servidores mediante multitud de protocolos, incluido HTTP.',
      syntax: 'curl [opciones] URL', example: 'curl -sS -H "Accept: application/json" https://api.ejemplo.com/estado',
      params: [['-s', 'Modo silencioso: oculta la barra de progreso.'], ['-S', 'Muestra errores aunque se use -s.'], ['-I', 'Solicita solo las cabeceras de la respuesta (HEAD).'], ['-o archivo', 'Guarda la respuesta en un archivo.'], ['-X método', 'Usa el método HTTP indicado (POST, PUT, DELETE…).']],
    },
    {
      id: 'wget', name: 'wget', category: 'redes',
      desc: 'Descarga archivos desde servidores web y FTP, con soporte para reanudar y descargar en segundo plano.',
      syntax: 'wget [opciones] URL', example: 'wget -c https://ejemplo.com/archivo-grande.iso',
      params: [['-c', 'Continúa una descarga interrumpida.'], ['-O archivo', 'Guarda la descarga con el nombre indicado.'], ['-q', 'Modo silencioso.'], ['-b', 'Ejecuta la descarga en segundo plano.'], ['--limit-rate', 'Limita la velocidad de descarga (por ejemplo 500k).']],
    },
    {
      id: 'dig', name: 'dig', category: 'redes',
      desc: 'Consulta servidores DNS y muestra la respuesta completa de una resolución.',
      syntax: 'dig [@servidor] nombre [tipo]', example: 'dig @1.1.1.1 ejemplo.com MX +short',
      params: [['@servidor', 'Servidor DNS que se consulta; si se omite, usa los del sistema.'], ['tipo', 'Registro a consultar: A, AAAA, MX, NS, TXT, CNAME…'], ['+short', 'Muestra una respuesta resumida.'], ['+trace', 'Sigue la delegación desde los servidores raíz.']],
      note: 'Alternativas habituales si dig no está instalado: `nslookup`, `host` o `resolvectl query` en sistemas con systemd-resolved.',
    },
    {
      id: 'ssh', name: 'ssh', category: 'redes',
      desc: 'Abre una sesión remota cifrada o ejecuta comandos en otro equipo a través del protocolo SSH.',
      syntax: 'ssh [opciones] usuario@host [comando]', example: 'ssh -i ~/.ssh/id_ed25519 -p 2222 ana@192.168.1.20',
      params: [['usuario@host', 'Credenciales y destino de la conexión.'], ['-p puerto', 'Puerto del servidor SSH (por defecto 22).'], ['-i archivo', 'Clave privada que se usa para autenticarse.'], ['-L local:destino:remoto', 'Crea un túnel local (reenvío de puertos).'], ['-v', 'Muestra información de depuración de la conexión.']],
    },
    {
      id: 'scp', name: 'scp', category: 'redes',
      desc: 'Copia archivos entre equipos a través de SSH de forma sencilla.',
      syntax: 'scp [opciones] origen destino', example: 'scp -P 2222 ./backup.tar.gz ana@192.168.1.20:/home/ana/',
      params: [['origen / destino', 'Rutas locales o remotas con el formato usuario@host:ruta.'], ['-P puerto', 'Puerto SSH en mayúscula (distinto de -p de ssh).'], ['-r', 'Copia directorios de forma recursiva.'], ['-i archivo', 'Clave privada para autenticarse.']],
      note: 'Para copias grandes o incrementales, `rsync -avz` suele ser más eficiente porque solo transfiere los cambios.',
    },

    /* ---------- Paquetes ---------- */
    {
      id: 'apt-update', name: 'apt update', category: 'paquetes',
      desc: 'Actualiza la lista local de paquetes disponibles en Debian, Ubuntu y derivados. No instala ni actualiza programas.',
      syntax: 'sudo apt update', example: 'sudo apt update && sudo apt upgrade -y',
      params: [['sudo', 'Se necesitan privilegios de administrador.'], ['update', 'Refresca el índice de paquetes desde los repositorios configurados.'], ['apt upgrade', 'Instala las versiones nuevas disponibles sin quitar paquetes.'], ['apt full-upgrade', 'Actualiza permitiendo cambios en las dependencias.']],
    },
    {
      id: 'apt-install', name: 'apt install', category: 'paquetes',
      desc: 'Instala paquetes nuevos desde los repositorios de Debian, Ubuntu y derivados.',
      syntax: 'sudo apt install paquete…', example: 'sudo apt install -y ripgrep',
      params: [['-y', 'Responde sí automáticamente a la confirmación.'], ['--no-install-recommends', 'Evita instalar dependencias recomendadas opcionales.'], ['paquete', 'Nombre del paquete; pueden indicarse varios.']],
    },
    {
      id: 'apt-remove', name: 'apt remove', category: 'paquetes',
      desc: 'Desinstala paquetes conservando los archivos de configuración.',
      syntax: 'sudo apt remove paquete…', example: 'sudo apt remove --auto-remove cowsay',
      params: [['remove', 'Elimina el paquete pero mantiene su configuración.'], ['purge', 'Elimina también los archivos de configuración.'], ['--auto-remove', 'Quita dependencias que ya no son necesarias.']],
    },
    {
      id: 'dnf-install', name: 'dnf install', category: 'paquetes',
      desc: 'Instala paquetes en Fedora, RHEL y derivados mediante DNF.',
      syntax: 'sudo dnf install paquete…', example: 'sudo dnf install -y htop',
      params: [['-y', 'Confirma automáticamente la instalación.'], ['search', 'Busca paquetes por nombre o descripción.'], ['remove', 'Desinstala un paquete.'], ['update', 'Actualiza los paquetes instalados.']],
    },
    {
      id: 'pacman-s', name: 'pacman -S', category: 'paquetes',
      desc: 'Instala paquetes oficiales en Arch Linux y derivados como Manjaro o EndeavourOS.',
      syntax: 'sudo pacman -S paquete…', example: 'sudo pacman -S --needed git neovim',
      params: [['-S', 'Sincroniza e instala paquetes.'], ['-Syu', 'Actualiza todo el sistema (bases de datos y paquetes).'], ['--needed', 'Evita reinstalar paquetes que ya están al día.'], ['-Rns', 'Elimina un paquete con sus dependencias y configuración.']],
    },
    {
      id: 'snap-install', name: 'snap install', category: 'paquetes',
      desc: 'Instala aplicaciones empaquetadas como Snap, disponibles en muchas distribuciones.',
      syntax: 'sudo snap install paquete', example: 'sudo snap install --classic code',
      params: [['--classic', 'Usa confinamiento clásico para paquetes que necesitan más acceso al sistema.'], ['remove', 'Desinstala un snap.'], ['list', 'Muestra los snaps instalados.'], ['refresh', 'Actualiza los snaps instalados.']],
    },
    {
      id: 'pip-install', name: 'pip install', category: 'paquetes',
      desc: 'Instala paquetes y bibliotecas de Python desde PyPI.',
      syntax: 'pip install [opciones] paquete…', example: 'pip install requests==2.32.3',
      params: [['-r requirements.txt', 'Instala todas las dependencias listadas en un archivo.'], ['--user', 'Instala en el directorio del usuario actual.'], ['-U', 'Actualiza el paquete a la última versión.'], ['--break-system-packages', 'Permite instalar en el Python del sistema aunque esté gestionado por el SO; úsalo con cuidado.']],
      note: 'Dentro de un proyecto es recomendable usar un entorno virtual (`python -m venv .venv`) antes de instalar dependencias.',
    },

    /* ---------- Servicios ---------- */
    {
      id: 'systemctl', name: 'systemctl', category: 'servicios',
      desc: 'Controla servicios y unidades de systemd: iniciar, detener, reiniciar o recargar.',
      syntax: 'sudo systemctl {start|stop|restart|reload} servicio', example: 'sudo systemctl restart nginx',
      params: [['start / stop', 'Inicia o detiene el servicio inmediatamente.'], ['restart', 'Detiene y vuelve a iniciar el servicio.'], ['reload', 'Recarga la configuración sin cortar el servicio, si lo admite.'], ['--now', 'Se combina con enable/disable para actuar también en el momento.']],
    },
    {
      id: 'systemctl-status', name: 'systemctl status', category: 'servicios',
      desc: 'Muestra el estado detallado de un servicio o de todo el sistema.',
      syntax: 'systemctl status [servicio]', example: 'systemctl status ssh --no-pager',
      params: [['servicio', 'Unidad que se quiere consultar; sin argumentos resume el estado del sistema.'], ['--no-pager', 'Imprime la salida directamente sin abrir el paginador.'], ['-l', 'No trunca las líneas largas.']],
      note: 'Códigos de salida útiles para scripts: 0 activo, 3 inactivo y 4 unidad desconocida.',
    },
    {
      id: 'systemctl-enable', name: 'systemctl enable', category: 'servicios',
      desc: 'Configura un servicio para que se inicie automáticamente con el sistema y gestiona sus unidades.',
      syntax: 'sudo systemctl enable [--now] servicio', example: 'sudo systemctl enable --now docker',
      params: [['enable / disable', 'Activa o desactiva el arranque automático.'], ['--now', 'Inicia o detiene el servicio además de habilitarlo o deshabilitarlo.'], ['list-unit-files', 'Lista todas las unidades y si están habilitadas.'], ['daemon-reload', 'Recarga las definiciones de unidades tras editar archivos .service.']],
    },
    {
      id: 'journalctl', name: 'journalctl', category: 'servicios',
      desc: 'Consulta los registros del sistema y de los servicios gestionados por systemd.',
      syntax: 'journalctl [opciones]', example: 'journalctl -u nginx -n 50 --no-pager',
      params: [['-u unidad', 'Filtra por una unidad o servicio concreto.'], ['-n N', 'Muestra las últimas N líneas.'], ['-f', 'Sigue la salida en tiempo real (equivalente a tail -f).'], ['-p err', 'Filtra por prioridad: emerg, alert, crit, err, warning, notice, info o debug.'], ['--since / --until', 'Limita por fecha o por expresiones como «yesterday» o «1 hour ago».']],
    },
    {
      id: 'service', name: 'service', category: 'servicios',
      desc: 'Gestiona servicios en sistemas con scripts de inicio SysV; en distribuciones modernas suele delegar en systemd.',
      syntax: 'sudo service nombre {start|stop|restart|status}', example: 'sudo service cron status',
      params: [['nombre', 'Nombre del servicio.'], ['status', 'Muestra el estado del servicio.'], ['start / stop / restart', 'Inicia, detiene o reinicia el servicio.']],
      note: 'En sistemas con systemd, prefiere `systemctl`; `service` se mantiene por compatibilidad.',
    },
    {
      id: 'systemd-analyze', name: 'systemd-analyze', category: 'servicios',
      desc: 'Analiza el tiempo de arranque y detecta unidades lentas o problemáticas.',
      syntax: 'systemd-analyze [comando]', example: 'systemd-analyze blame | head -n 15',
      params: [['time', 'Resumen del tiempo total de arranque (firmware, cargador, kernel, usuarios).'], ['blame', 'Lista las unidades ordenadas por tiempo de inicialización.'], ['critical-chain', 'Muestra la cadena crítica que determina el tiempo de arranque.'], ['verify archivo.service', 'Comprueba la sintaxis de una unidad systemd.']],
    },

    /* ---------- Administración del sistema ---------- */
    {
      id: 'uname', name: 'uname', category: 'admin',
      desc: 'Muestra información del kernel y del sistema operativo.',
      syntax: 'uname [opciones]', example: 'uname -a',
      params: [['-a', 'Toda la información disponible.'], ['-r', 'Versión del kernel.'], ['-m', 'Arquitectura de la máquina (x86_64, aarch64…).'], ['-s', 'Nombre del kernel (normalmente Linux).']],
    },
    {
      id: 'hostnamectl', name: 'hostnamectl', category: 'admin',
      desc: 'Consulta o cambia el nombre del equipo y otra información básica del sistema.',
      syntax: 'hostnamectl [comando] [valor]', example: 'sudo hostnamectl set-hostname nexus-pc',
      params: [['status', 'Muestra nombre, SO, kernel y arquitectura (opción por defecto).'], ['set-hostname', 'Cambia el nombre del equipo de forma permanente.'], ['set-chassis', 'Define el tipo de equipo (desktop, laptop, server…).']],
    },
    {
      id: 'timedatectl', name: 'timedatectl', category: 'admin',
      desc: 'Consulta y configura el reloj del sistema, la zona horaria y la sincronización NTP.',
      syntax: 'timedatectl [comando]', example: 'sudo timedatectl set-timezone Europe/Madrid',
      params: [['status', 'Muestra la hora local, UTC, zona horaria y estado de NTP.'], ['set-timezone', 'Cambia la zona horaria (lista con `timedatectl list-timezones`).'], ['set-ntp true|false', 'Activa o desactiva la sincronización automática por red.'], ['set-time', 'Fija la hora manualmente; requiere desactivar antes NTP.']],
    },
    {
      id: 'df', name: 'df', category: 'admin',
      desc: 'Muestra el espacio usado y disponible en los sistemas de archivos montados.',
      syntax: 'df [opciones] [ruta…]', example: 'df -hT',
      params: [['-h', 'Tamaños legibles (K, M, G, T).'], ['-T', 'Muestra el tipo de sistema de archivos.'], ['-i', 'Consulta el uso de inodos en lugar del espacio.'], ['-x tipo', 'Excluye sistemas de archivos del tipo indicado.']],
    },
    {
      id: 'du', name: 'du', category: 'admin',
      desc: 'Calcula el espacio en disco que ocupan archivos y directorios.',
      syntax: 'du [opciones] [ruta…]', example: 'du -sh * | sort -h',
      params: [['-h', 'Tamaños legibles.'], ['-s', 'Muestra solo el total de cada argumento.'], ['-a', 'Incluye también los archivos individuales.'], ['--max-depth=N', 'Limita la profundidad del informe.']],
    },
    {
      id: 'free', name: 'free', category: 'admin',
      desc: 'Muestra la memoria RAM y la memoria de intercambio (swap) disponible y en uso.',
      syntax: 'free [opciones]', example: 'free -h',
      params: [['-h', 'Cantidades legibles (Gi, Mi…).'], ['-m / -g', 'Muestra los valores en mebibytes o gibibytes.'], ['-s segundos', 'Actualiza la salida cada cierto número de segundos.'], ['-t', 'Añade una línea de totales.']],
    },
    {
      id: 'uptime', name: 'uptime', category: 'admin',
      desc: 'Indica cuánto tiempo lleva encendido el sistema, cuántos usuarios hay y la carga media.',
      syntax: 'uptime [opciones]', example: 'uptime -p',
      params: [['-p', 'Muestra el tiempo de actividad en formato legible («up 3 days, 4 hours»).'], ['-s', 'Muestra la fecha y hora del último arranque.']],
      note: 'La carga media son tres medias exponenciales (1, 5 y 15 minutos) de procesos ejecutables o en espera de E/S.',
    },
    {
      id: 'lsblk', name: 'lsblk', category: 'admin',
      desc: 'Lista los dispositivos de bloque (discos, particiones y volúmenes) en forma de árbol.',
      syntax: 'lsblk [opciones]', example: 'lsblk -f',
      params: [['-f', 'Muestra sistemas de archivos, etiquetas, UUID y punto de montaje.'], ['-o campos', 'Selecciona las columnas que se muestran.'], ['-p', 'Muestra las rutas completas de los dispositivos.'], ['-a', 'Incluye también dispositivos vacíos.']],
    },
    {
      id: 'crontab', name: 'crontab', category: 'admin',
      desc: 'Edita, lista o elimina las tareas programadas del usuario actual.',
      syntax: 'crontab [-l | -e | -r] [-u usuario]', example: 'crontab -e',
      params: [['-l', 'Lista las tareas programadas actuales.'], ['-e', 'Abre el editor para modificar la tabla de tareas.'], ['-r', 'Elimina toda la tabla de tareas (con precaución).'], ['-u usuario', 'Actúa sobre otro usuario; requiere privilegios.']],
      note: 'Formato de cada línea: `minuto hora día-del-mes mes día-de-la-semana comando`. Por ejemplo, `0 3 * * * /home/ana/backup.sh` ejecuta el script cada día a las 03:00.',
    },
  ];

  // Convierte `texto` entre acentos graves en <code> seguro
  function inlineCode(text) {
    return escapeHtml(text).replace(/`([^`]+)`/g, '<code>$1</code>');
  }

  function mount(container) {
    container.innerHTML = `
      <div class="tool-stack">
        <div class="tool-note"><i data-lucide="shield-check"></i><span><strong>Catálogo de consulta, no una terminal.</strong> NEXUS nunca ejecuta estos comandos en tu equipo: solo muestra su sintaxis, un ejemplo y la explicación de sus parámetros para que los copies y los uses donde tú decidas.</span></div>

        <div class="linux-layout">
          <aside class="linux-sidebar" id="linuxSidebar" aria-label="Categorías de comandos"></aside>

          <section aria-label="Comandos">
            <div class="linux-search-row">
              <div class="input-icon">
                <i data-lucide="search"></i>
                <input class="input" id="linuxSearch" type="search" placeholder="Buscar comando, parámetro o tarea…" aria-label="Buscar comandos de Linux" autocomplete="off" spellcheck="false">
              </div>
              <button class="icon-btn" type="button" data-linux-clear-search aria-label="Limpiar búsqueda" title="Limpiar búsqueda"><i data-lucide="x"></i></button>
            </div>
            <div class="tool-actions tool-actions-between" style="margin-bottom:10px">
              <span class="tool-eyebrow" id="linuxContext">Todos los comandos</span>
              <span class="tool-badge is-muted" id="linuxCount"></span>
            </div>
            <div class="linux-list" id="linuxList" aria-live="polite"></div>
          </section>
        </div>
      </div>`;

    const sidebar = container.querySelector('#linuxSidebar');
    const listEl = container.querySelector('#linuxList');
    const searchInput = container.querySelector('#linuxSearch');
    const contextEl = container.querySelector('#linuxContext');
    const countEl = container.querySelector('#linuxCount');
    const clearSearchBtn = container.querySelector('[data-linux-clear-search]');
    const openIds = new Set(['ls']); // 'ls' empieza abierto como demostración
    const filters = { category: 'all', query: '' };

    function favorites() {
      return new Set(Nexus.store.getState().settings.linuxFavorites);
    }
    function countByCategory(categoryId) {
      return COMMANDS.filter((command) => command.category === categoryId).length;
    }
    function filteredCommands(favs) {
      const query = normalizeText(filters.query.trim());
      return COMMANDS.filter((command) => {
        if (filters.category === 'favoritos') {
          if (!favs.has(command.id)) return false;
        } else if (filters.category !== 'all' && command.category !== filters.category) {
          return false;
        }
        if (!query) return true;
        const category = CATEGORY_BY_ID[command.category];
        const haystack = normalizeText([
          command.name, command.desc, command.syntax, command.example, category.label,
          ...command.params.flat(), command.note || '',
        ].join(' '));
        return query.split(/\s+/).every((word) => haystack.includes(word));
      });
    }

    function renderSidebar(favs) {
      const item = (id, icon, label, count, extraClass = '') => {
        const active = filters.category === id;
        return `<button class="linux-cat ${active ? 'is-active' : ''} ${extraClass}" type="button" data-linux-cat="${id}" aria-pressed="${active}">
          <i data-lucide="${icon}"></i><span class="linux-cat-label">${escapeHtml(label)}</span><span class="linux-cat-count">${count}</span>
        </button>`;
      };
      sidebar.innerHTML = `
        <div class="linux-side-title">Explorar</div>
        ${item('all', 'library', 'Todos los comandos', COMMANDS.length)}
        ${CATEGORIES.map((category) => item(category.id, category.icon, category.label, countByCategory(category.id))).join('')}
        <div class="tool-divider" style="margin:6px 2px"></div>
        ${item('favoritos', 'star', 'Mis favoritos', favs.size)}
      `;
      Nexus.icons.refresh(sidebar);
    }

    function cardTemplate(command, favs) {
      const category = CATEGORY_BY_ID[command.category];
      const open = openIds.has(command.id);
      const fav = favs.has(command.id);
      const paramsHtml = command.params.map(([token, text]) => `<div class="linux-param"><code>${escapeHtml(token)}</code><span>${inlineCode(text)}</span></div>`).join('');
      return `
        <article class="linux-card ${open ? 'is-open' : ''}" data-linux-id="${escapeHtml(command.id)}">
          <div class="linux-card-head">
            <button class="linux-card-main" type="button" data-linux-toggle aria-expanded="${open}" aria-label="${open ? 'Ocultar' : 'Mostrar'} detalles de ${escapeHtml(command.name)}">
              <span class="linux-cmd-name">${escapeHtml(command.name)}<span class="linux-cat-chip">${escapeHtml(category.label)}</span></span>
              <span class="linux-cmd-desc" style="display:block">${inlineCode(command.desc)}</span>
              <span class="linux-cmd-syntax"><i data-lucide="terminal" style="width:13px;height:13px;flex-shrink:0"></i>${escapeHtml(command.syntax)}</span>
            </button>
            <div class="linux-card-actions">
              <button class="icon-btn icon-btn-sm linux-copy-btn" type="button" data-linux-copy-example aria-label="Copiar ejemplo de ${escapeHtml(command.name)}" title="Copiar ejemplo"><i data-lucide="copy"></i></button>
              <button class="icon-btn icon-btn-sm linux-fav-btn ${fav ? 'is-active' : ''}" type="button" data-linux-fav aria-pressed="${fav}" aria-label="${fav ? 'Quitar de favoritos' : 'Añadir a favoritos'}: ${escapeHtml(command.name)}" title="${fav ? 'Quitar de favoritos' : 'Añadir a favoritos'}"><i data-lucide="star"></i></button>
              <button class="icon-btn icon-btn-sm linux-card-toggle" type="button" data-linux-toggle aria-expanded="${open}" aria-label="${open ? 'Ocultar' : 'Mostrar'} detalles de ${escapeHtml(command.name)}" title="${open ? 'Ocultar detalles' : 'Mostrar detalles'}"><i data-lucide="chevron-down"></i></button>
            </div>
          </div>
          <div class="linux-card-body">
            <span class="tool-eyebrow">Ejemplo</span>
            <div class="linux-example" style="margin-top:6px">
              <code>${escapeHtml(command.example)}</code>
              <button class="icon-btn icon-btn-sm" type="button" data-linux-copy-example aria-label="Copiar ejemplo de ${escapeHtml(command.name)}" title="Copiar ejemplo"><i data-lucide="copy"></i></button>
            </div>
            <p class="linux-params-title">Parámetros y piezas clave</p>
            <div class="linux-params">${paramsHtml}</div>
            ${command.note ? `<div class="tool-note" style="margin-top:11px"><i data-lucide="info"></i><span>${inlineCode(command.note)}</span></div>` : ''}
          </div>
        </article>`;
    }

    function renderList() {
      const favs = favorites();
      renderSidebar(favs);
      const list = filteredCommands(favs);

      if (filters.category === 'favoritos' && favs.size === 0) {
        contextEl.textContent = 'Mis favoritos';
      } else if (filters.category === 'all') {
        contextEl.textContent = 'Todos los comandos';
      } else if (filters.category === 'favoritos') {
        contextEl.textContent = 'Mis favoritos';
      } else {
        contextEl.textContent = CATEGORY_BY_ID[filters.category].label;
      }
      countEl.textContent = `${list.length} de ${COMMANDS.length} comandos`;

      if (!list.length) {
        const noFavs = filters.category === 'favoritos' && favs.size === 0 && !filters.query.trim();
        listEl.innerHTML = Nexus.ui.emptyState({
          icon: noFavs ? 'star' : 'search-x',
          title: noFavs ? 'Todavía no tienes favoritos' : 'Sin resultados',
          text: noFavs
            ? 'Pulsa la estrella de cualquier comando para guardarlo aquí y consultarlo rápido cuando lo necesites.'
            : `Ningún comando coincide con ${filters.query.trim() ? `«${filters.query.trim()}»` : 'los filtros actuales'}. Prueba con otro término o cambia de categoría.`,
          compact: true,
          action: { label: 'Ver todos los comandos', icon: 'rotate-ccw', action: 'linux-reset', variant: 'ghost' },
        });
        Nexus.icons.refresh(listEl);
        return;
      }
      listEl.innerHTML = list.map((command) => cardTemplate(command, favs)).join('');
      Nexus.icons.refresh(listEl);
    }

    function setCategory(id) {
      if (filters.category === id) return;
      filters.category = id;
      renderList();
      if (window.matchMedia('(max-width: 1024px)').matches) {
        listEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }

    function toggleFavorite(id) {
      const command = COMMANDS.find((entry) => entry.id === id);
      if (!command) return;
      let added = false;
      const ok = Nexus.store.commit((draft) => {
        const set = new Set(draft.settings.linuxFavorites);
        added = !set.has(id);
        if (added) set.add(id); else set.delete(id);
        draft.settings.linuxFavorites = Array.from(set).slice(0, 120);
        return true;
      }, { render: false, source: 'linux-favorites' });
      if (!ok) return;
      renderList();
      Nexus.toast(added ? 'Añadido a favoritos' : 'Quitado de favoritos', added ? `«${command.name}» se guardó en tus favoritos de Linux.` : `«${command.name}» ya no está en tus favoritos de Linux.`, added ? 'success' : 'info', 2000);
    }

    sidebar.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-linux-cat]');
      if (btn) setCategory(btn.dataset.linuxCat);
    });

    listEl.addEventListener('click', (event) => {
      if (event.target.closest('[data-action="linux-reset"]')) {
        filters.category = 'all';
        filters.query = '';
        searchInput.value = '';
        renderList();
        return;
      }
      const card = event.target.closest('[data-linux-id]');
      if (!card) return;
      const id = card.dataset.linuxId;
      const command = COMMANDS.find((entry) => entry.id === id);
      if (!command) return;

      if (event.target.closest('[data-linux-copy-example]')) {
        Nexus.copy(command.example, `Ejemplo de ${command.name}`);
        return;
      }
      if (event.target.closest('[data-linux-fav]')) {
        toggleFavorite(id);
        return;
      }
      if (event.target.closest('[data-linux-toggle]')) {
        if (openIds.has(id)) openIds.delete(id); else openIds.add(id);
        renderList();
      }
    });

    // La búsqueda no reemplaza el input, así se conserva el foco al escribir
    searchInput.addEventListener('input', () => {
      filters.query = searchInput.value;
      renderList();
    });
    searchInput.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && searchInput.value) {
        event.preventDefault();
        searchInput.value = '';
        filters.query = '';
        renderList();
      }
    });
    clearSearchBtn.addEventListener('click', () => {
      searchInput.value = '';
      filters.query = '';
      if (filters.category !== 'all' && filters.category !== 'favoritos') filters.category = 'all';
      renderList();
      searchInput.focus();
    });

    renderList();
    Nexus.icons.refresh();
  }

  Nexus.toolbox.register({ id: 'linux', mount });
})(window.Nexus);
