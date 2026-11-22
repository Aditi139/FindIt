#!/bin/bash
# ============================================================
# FindIt - Nagios Core Installation Script for Ubuntu 24.04
# Run with: sudo bash install_nagios.sh
# ============================================================

set -e  # Exit on any error

NAGIOS_VERSION="4.5.9"
NAGIOS_PLUGINS_VERSION="2.4.12"
BUILD_DIR="/tmp/nagios-build"
NAGIOS_HOME="/usr/local/nagios"
WEB_PORT="8080"
ADMIN_USER="nagiosadmin"
ADMIN_PASS="admin123"

echo ""
echo "============================================================"
echo " FindIt - Nagios Core $NAGIOS_VERSION Installation"
echo " Ubuntu 24.04 LTS (WSL2)"
echo "============================================================"
echo ""

# ── Step 1: Install Dependencies ──
echo "[Step 1/8] Installing build dependencies..."
apt-get update -qq
apt-get install -y -qq autoconf gcc libc6 make wget unzip \
    apache2 apache2-utils php libapache2-mod-php \
    libgd-dev libssl-dev bc gawk dc build-essential \
    snmp libnet-snmp-perl gettext fping openssl > /dev/null 2>&1
echo "  ✅ Dependencies installed"

# ── Step 2: Create Nagios User/Group ──
echo "[Step 2/8] Creating Nagios user and groups..."
getent group nagios > /dev/null 2>&1 || groupadd nagios
getent group nagcmd > /dev/null 2>&1 || groupadd nagcmd
id nagios > /dev/null 2>&1 || useradd -g nagios -G nagcmd -s /bin/false nagios
usermod -aG nagcmd www-data 2>/dev/null || true
echo "  ✅ User 'nagios' and groups created"

# ── Step 3: Download & Compile Nagios Core ──
mkdir -p "$BUILD_DIR"

if [ -f "$NAGIOS_HOME/bin/nagios" ]; then
    echo "[Step 3/8] Nagios Core already installed, skipping compilation..."
    echo "  ✅ Nagios binary exists at $NAGIOS_HOME/bin/nagios"
else
    echo "[Step 3/8] Downloading and compiling Nagios Core $NAGIOS_VERSION..."
    cd "$BUILD_DIR"
    
    if [ ! -f "nagios-${NAGIOS_VERSION}.tar.gz" ]; then
        wget -q "https://github.com/NagiosEnterprises/nagioscore/releases/download/nagios-${NAGIOS_VERSION}/nagios-${NAGIOS_VERSION}.tar.gz"
    fi
    
    tar xzf "nagios-${NAGIOS_VERSION}.tar.gz"
    cd "nagios-${NAGIOS_VERSION}"
    
    echo "  Configuring..."
    ./configure --with-httpd-conf=/etc/apache2/sites-enabled > /dev/null 2>&1
    
    echo "  Compiling (this may take 2-3 minutes)..."
    make all > /dev/null 2>&1
    
    echo "  Installing..."
    make install > /dev/null 2>&1
    make install-daemoninit > /dev/null 2>&1
    make install-commandmode > /dev/null 2>&1
    make install-config > /dev/null 2>&1
    make install-webconf > /dev/null 2>&1
    
    echo "  ✅ Nagios Core $NAGIOS_VERSION compiled and installed"
fi

# ── Step 4: Download & Compile Nagios Plugins ──
if [ -f "$NAGIOS_HOME/libexec/check_http" ]; then
    echo "[Step 4/8] Nagios Plugins already installed, skipping..."
    echo "  ✅ check_http plugin exists"
else
    echo "[Step 4/8] Downloading and compiling Nagios Plugins $NAGIOS_PLUGINS_VERSION..."
    cd "$BUILD_DIR"
    
    if [ ! -f "nagios-plugins-${NAGIOS_PLUGINS_VERSION}.tar.gz" ]; then
        wget -q "https://github.com/nagios-plugins/nagios-plugins/releases/download/release-${NAGIOS_PLUGINS_VERSION}/nagios-plugins-${NAGIOS_PLUGINS_VERSION}.tar.gz"
    fi
    
    tar xzf "nagios-plugins-${NAGIOS_PLUGINS_VERSION}.tar.gz"
    cd "nagios-plugins-${NAGIOS_PLUGINS_VERSION}"
    
    echo "  Configuring..."
    ./configure --with-nagios-user=nagios --with-nagios-group=nagios > /dev/null 2>&1
    
    echo "  Compiling (this may take 3-5 minutes)..."
    make > /dev/null 2>&1
    
    echo "  Installing..."
    make install > /dev/null 2>&1
    
    echo "  ✅ Nagios Plugins $NAGIOS_PLUGINS_VERSION installed"
fi

# ── Step 5: Configure Apache for Nagios Web UI ──
echo "[Step 5/8] Configuring Apache for Nagios web interface on port $WEB_PORT..."

# Enable required Apache modules
a2enmod rewrite > /dev/null 2>&1 || true
a2enmod cgi > /dev/null 2>&1 || true

# Set admin password
htpasswd -cb "$NAGIOS_HOME/etc/htpasswd.users" "$ADMIN_USER" "$ADMIN_PASS" 2>/dev/null

# Disable Apache default port-80 site & Listen 80 so Nginx keeps port 80
a2dissite 000-default > /dev/null 2>&1 || rm -f /etc/apache2/sites-enabled/000-default.conf
if [ -f /etc/apache2/ports.conf ]; then
    [ ! -f /etc/apache2/ports.conf.bak ] && cp /etc/apache2/ports.conf /etc/apache2/ports.conf.bak
    sed -i 's/^Listen[[:space:]]\+80[[:space:]]*$/# Listen 80 (disabled for Nginx)/' /etc/apache2/ports.conf
fi

# Create Apache virtual host for Nagios on port 8080
cat > /etc/apache2/sites-enabled/nagios.conf << APACHECONF
# Nagios Web Interface - Port $WEB_PORT
Listen $WEB_PORT

<VirtualHost *:$WEB_PORT>
    ServerName localhost

    ScriptAlias /nagios/cgi-bin "$NAGIOS_HOME/sbin"
    Alias /nagios "$NAGIOS_HOME/share"

    <Directory "$NAGIOS_HOME/sbin">
        Options ExecCGI
        AllowOverride None
        Order allow,deny
        Allow from all
        Require all granted
        AuthName "Nagios Access"
        AuthType Basic
        AuthUserFile $NAGIOS_HOME/etc/htpasswd.users
        Require valid-user
    </Directory>

    <Directory "$NAGIOS_HOME/share">
        Options None
        AllowOverride None
        Order allow,deny
        Allow from all
        Require all granted
        AuthName "Nagios Access"
        AuthType Basic
        AuthUserFile $NAGIOS_HOME/etc/htpasswd.users
        Require valid-user
    </Directory>
</VirtualHost>
APACHECONF

echo "  ✅ Apache configured on port $WEB_PORT"

# ── Step 6: Deploy FindIt Monitoring Config ──
echo "[Step 6/8] Deploying FindIt monitoring configuration..."

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
FINDIT_CFG="$SCRIPT_DIR/../nagios/findit_http.cfg"

if [ -f "$FINDIT_CFG" ]; then
    cp "$FINDIT_CFG" "$NAGIOS_HOME/etc/objects/findit_http.cfg"
    chown nagios:nagios "$NAGIOS_HOME/etc/objects/findit_http.cfg"
    echo "  ✅ Copied findit_http.cfg to Nagios objects"
else
    echo "  ⚠️  findit_http.cfg not found at $FINDIT_CFG"
    echo "  Creating from current directory..."
    
    # Try alternative path
    ALT_CFG="/mnt/d/INT333_PROJECT_LOST&FOUND/devops/nagios/findit_http.cfg"
    if [ -f "$ALT_CFG" ]; then
        cp "$ALT_CFG" "$NAGIOS_HOME/etc/objects/findit_http.cfg"
        chown nagios:nagios "$NAGIOS_HOME/etc/objects/findit_http.cfg"
        echo "  ✅ Copied from alternative path"
    fi
fi

# Add FindIt config to nagios.cfg if not already present
if ! grep -q "findit_http.cfg" "$NAGIOS_HOME/etc/nagios.cfg"; then
    echo "cfg_file=$NAGIOS_HOME/etc/objects/findit_http.cfg" >> "$NAGIOS_HOME/etc/nagios.cfg"
    echo "  ✅ Added findit_http.cfg to nagios.cfg"
else
    echo "  ✅ findit_http.cfg already in nagios.cfg"
fi

# ── Step 7: Validate Configuration ──
echo "[Step 7/8] Validating Nagios configuration..."
if $NAGIOS_HOME/bin/nagios -v $NAGIOS_HOME/etc/nagios.cfg 2>&1 | tail -5; then
    echo "  ✅ Configuration validation passed"
else
    echo "  ❌ Configuration validation failed! Check errors above."
    exit 1
fi

# ── Step 8: Start Services ──
echo "[Step 8/8] Starting Nagios and Apache services..."

# Restart Apache
service apache2 restart 2>/dev/null || systemctl restart apache2 2>/dev/null || apachectl restart
echo "  ✅ Apache restarted"

# Start Nagios
service nagios restart 2>/dev/null || systemctl restart nagios 2>/dev/null || $NAGIOS_HOME/bin/nagios -d $NAGIOS_HOME/etc/nagios.cfg
echo "  ✅ Nagios started"

# ── Final Verification ──
echo ""
echo "============================================================"
echo " ✅ NAGIOS CORE INSTALLATION COMPLETE"
echo "============================================================"
echo ""
echo " 📊 Nagios Web:  http://localhost:$WEB_PORT/nagios/"
echo " 👤 Username:    $ADMIN_USER"
echo " 🔑 Password:    $ADMIN_PASS"
echo ""
echo " 📡 Monitoring:"
echo "   • FindIt Homepage (HTTP on port 80)"
echo "   • API Health Endpoint (/api/health)"
echo "   • Items API Endpoint (/api/items/stats/summary)"
echo ""
echo " 🔍 Verify with:"
echo "   curl -u $ADMIN_USER:$ADMIN_PASS http://localhost:$WEB_PORT/nagios/"
echo "   $NAGIOS_HOME/bin/nagios -v $NAGIOS_HOME/etc/nagios.cfg"
echo "   systemctl status nagios"
echo "============================================================"
