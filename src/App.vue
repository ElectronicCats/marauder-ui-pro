<template>
  <div class="min-h-screen flex flex-col bg-zinc-950 p-4 gap-4 text-zinc-300 overflow-y-auto">
    <MobileBlocker />

    <!-- Header -->
    <div
      class="bg-black rounded-lg border border-zinc-800 shadow-lg p-2 px-4 flex flex-col md:flex-row justify-between items-center gap-4 bg-zinc-900/50 backdrop-blur-md">
      <img :src="pwnterreyLogo" alt="Pwnterrey" class="h-10 md:h-12 object-contain" />
      <div class="flex items-center space-x-2 md:space-x-4">
        <!-- Demo Mode Button -->
        <button v-if="!serialConnection.isConnected.value" @click="toggleDemoMode"
          class="btn text-sm px-3 py-1.5"
          :class="isDemoMode ? 'btn-primary' : ''">
          {{ isDemoMode ? 'Exit Demo' : 'Try Demo' }}
        </button>

        <span class="hidden sm:inline text-sm text-zinc-400">Status:</span>
        
        <!-- Serial Connection Settings Dropdown -->
        <div v-if="!serialConnection.isConnected.value" class="relative">
          <button @click="showSettings = !showSettings" class="btn text-sm px-2 py-1.5 flex items-center justify-center gap-1 border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-4 h-4">
              <path stroke-linecap="round" stroke-linejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.43l-1.003.828c-.293.241-.438.613-.43.992a7.723 7.723 0 0 1 0 .255c-.008.378.137.75.43.991l1.004.827c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.47 6.47 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.43l1.004-.827c.292-.24.437-.613.43-.991a6.936 6.936 0 0 1 0-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.086.22-.128.332-.183.582-.495.644-.869l.214-1.28Z" />
              <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
            </svg>
            <span>Config</span>
          </button>
          
          <div v-if="showSettings" class="absolute right-0 mt-2 w-52 bg-zinc-900 border border-zinc-800 rounded shadow-xl p-3 z-50 flex flex-col gap-3 text-xs">
            <div class="flex flex-col gap-1">
              <span class="text-zinc-500 font-bold uppercase tracking-wider text-[9px]">Baud Rate</span>
              <select v-model="serialConnection.baudRateSetting.value" class="input-field w-full text-xs py-1 px-2 bg-zinc-950 text-zinc-100 border-zinc-800 rounded h-8">
                <option :value="9600">9600</option>
                <option :value="19200">19200</option>
                <option :value="38400">38400</option>
                <option :value="57600">57600</option>
                <option :value="115200">115200</option>
                <option :value="230400">230400</option>
                <option :value="460800">460800</option>
                <option :value="921600">921600</option>
              </select>
            </div>
            
            <div class="flex items-center justify-between border-t border-zinc-800 pt-2">
              <span class="text-zinc-400">DTR Signal</span>
              <input type="checkbox" v-model="serialConnection.dtrSetting.value" class="rounded bg-zinc-950 border-zinc-800 text-emerald-500 focus:ring-0 focus:ring-offset-0 cursor-pointer" />
            </div>

            <div class="flex items-center justify-between">
              <span class="text-zinc-400">RTS Signal</span>
              <input type="checkbox" v-model="serialConnection.rtsSetting.value" class="rounded bg-zinc-950 border-zinc-800 text-emerald-500 focus:ring-0 focus:ring-offset-0 cursor-pointer" />
            </div>

            <p class="text-[9px] text-zinc-500 italic mt-1 leading-normal">
              * Native USB CDC usually needs DTR: ON, RTS: OFF. External bridges (CH340/CP210) usually need DTR: OFF, RTS: OFF.
            </p>
          </div>
        </div>

        <button @click="handleConnect" v-if="!serialConnection.isConnected.value"
          class="btn btn-primary text-sm px-3 py-1.5">
          Connect
        </button>
        <button @click="handleDisconnect" v-if="serialConnection.isConnected.value"
          class="btn btn-danger text-sm px-3 py-1.5">
          Disconnect
        </button>
        <PlatformAuthBar />
      </div>
    </div>

    <!-- Main Content -->
    <div class="flex flex-col lg:flex-row gap-4">
      <!-- Left Sidebar -->
      <div class="w-full lg:w-1/4 flex flex-col gap-4">
        <!-- Command Builder -->
        <div class="card p-4">
          <CommandBuilder :rightContentView="rightContentView" />
        </div>

        <!-- System Utilities -->
        <SystemUtilities />

        <!-- Workflows -->
        <div
          class="card p-4">
          <h2 class="text-xl font-bold mb-4 text-zinc-100">Workflows</h2>
          <div class="space-y-2">
            <button v-for="workflow in workflows" :key="workflow.id" @click="openWorkflow(workflow)"
              class="w-full btn text-left mb-2">
              {{ workflow.name }}
            </button>
          </div>
        </div>
      </div>


      <!-- Right Content -->
      <div class="flex-1 flex flex-col gap-4">
        <!-- View Toggle -->
        <div class="mb-2 flex flex-wrap justify-center lg:justify-end gap-2">
          <button v-for="v in viewOptions" :key="v.key"
            @click="rightContentView = v.key"
            class="btn text-xs md:text-sm px-2 py-1 md:px-4 md:py-2"
            :class="rightContentView === v.key ? 'btn-accent' : ''">
            {{ v.label }}
          </button>
        </div>
        <!-- Active Command Indicator -->
        <div v-if="serialConnection.activeCommand.value"
          class="flex items-center justify-between bg-emerald-950/40 border border-emerald-800/50 rounded px-3 py-1.5 text-sm">
          <span class="font-mono text-emerald-400">
            <span class="inline-block w-2 h-2 bg-emerald-400 rounded-full mr-2 animate-pulse"></span>
            {{ serialConnection.activeCommand.value }}
          </span>
          <button @click="serialConnection.sendCommand('stopscan')" class="text-xs btn btn-danger py-1 px-2">
            Stop
          </button>
        </div>

        <!-- Terminal Output -->
        <div class="min-h-[12rem] h-48 terminal-container p-4 bg-zinc-950/50 backdrop-blur-sm mb-4">
          <TerminalOutput />
        </div>
        <!-- Content Panel -->
        <div class="flex-1 card p-4 min-h-0">
          <AccessPointTable v-if="rightContentView === 'ap'" />
          <NfcPanel v-else-if="rightContentView === 'nfc'" />
          <GpsPanel v-else-if="rightContentView === 'gps'" />
          <WardrivePanel v-else-if="rightContentView === 'wardrive'" />
          <StoragePanel v-else-if="rightContentView === 'storage'" />
        </div>
      </div>
    </div>

  </div>

  <Teleport to="body">
    <WorkflowDialog v-if="selectedWorkflow" :workflow="selectedWorkflow" @close="selectedWorkflow = null"
      @execute="executeWorkflow" />
  </Teleport>
</template>

<script setup>
import { ref, provide, onMounted, onUnmounted } from 'vue'
import MobileBlocker from './components/MobileBlocker.vue'
import CommandBuilder from './components/CommandBuilder.vue'
import TerminalOutput from './components/TerminalOutput.vue'
import AccessPointTable from './components/AccessPointTable.vue'
import GpsPanel from './components/GpsPanel.vue'
import WardrivePanel from './components/WardrivePanel.vue'
import NfcPanel from './components/NfcPanel.vue'
import StoragePanel from './components/StoragePanel.vue'
import WorkflowDialog from './components/WorkflowDialog.vue'
import SystemUtilities from './components/SystemUtilities.vue'
import PlatformAuthBar from './components/PlatformAuthBar.vue'
import pwnterreyLogo from './assets/Pwnterrey-1024x379.png'
import { useSerialConnection } from './utils/serialConnection'
import { generateDemoData, generateDemoTerminalOutput } from './utils/demoData'

const isDemoMode = ref(false)
const demoUpdateInterval = ref(null)
const showSettings = ref(false)

// State for right content view alternation
const rightContentView = ref('ap')
const viewOptions = [
  { key: 'ap', label: 'WiFi APs' },
  { key: 'nfc', label: 'NFC' },
  { key: 'gps', label: 'GPS' },
  { key: 'wardrive', label: 'Wardrive' },
  { key: 'storage', label: 'Storage' }
]

const switchToView = (view) => {
  rightContentView.value = view
}
provide('switchToView', switchToView)

// Add mobile detection
const isMobileDevice = ref(false)

onMounted(() => {
  const checkMobile = () => {
    isMobileDevice.value = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
      window.innerWidth <= 768
  }

  // Check on mount
  checkMobile()

  // Check on resize
  window.addEventListener('resize', checkMobile)

  // Cleanup
  onUnmounted(() => {
    window.removeEventListener('resize', checkMobile)
  })
})

const serialConnection = useSerialConnection()
provide('serialConnection', serialConnection)
const selectedWorkflow = ref(null)
const workflows = [
  {
    id: 'random-beacon-spam-list',
    name: 'Random Beacon Spam (List)',
    description: 'Generates a list of random SSIDs and broadcasts beacon frames using this list.',
    steps: [
      { command: 'ssid -a -g 50', description: 'Generate 50 random SSIDs' },
      { command: 'list -s', description: 'Display generated SSIDs' },
      { command: 'attack -t beacon -l', description: 'Execute beacon list attack' }
    ]
  },
  {
    id: 'random-beacon-spam-auto',
    name: 'Random Beacon Spam (Auto)',
    description: 'Broadcasts beacon frames with automatically generated random SSIDs.',
    steps: [
      { command: 'attack -t beacon -r', description: 'Execute random beacon spam attack' }
    ]
  },
  {
    id: 'targeted-pmkid-sniff',
    name: 'Targeted Active PMKID Sniff',
    description: 'Performs targeted PMKID sniffing on selected access points.',
    steps: [
      { command: 'scanap', description: 'Scan for access points' },
      { command: 'list -a', description: 'List available access points' },
      {
        command: 'select -a {targets}',
        description: 'Select target access points',
        requiresInput: true,
        inputLabel: 'Target AP indices (comma-separated)',
        placeholder: '0,1,2'
      },
      { command: 'list -a', description: 'Verify selected access points' },
      { command: 'sniffpmkid -d -l', description: 'Execute targeted PMKID sniff' }
    ]
  },
  {
    id: 'clone-ap-mac',
    name: 'Clone AP MAC',
    description: 'Scan APs, select a target AP, and clone its MAC.',
    steps: [
      { command: 'scanap', description: 'Scan for access points' },
      { command: 'list -a', description: 'List available access points' },
      {
        command: 'select -a {index}',
        description: 'Select AP index',
        requiresInput: true,
        inputLabel: 'AP index',
        placeholder: '0'
      },
      {
        command: 'cloneapmac -a {index}',
        description: 'Clone selected AP MAC',
        requiresInput: true,
        inputLabel: 'AP index',
        placeholder: '0'
      }
    ]
  },
  {
    id: 'clone-station-mac',
    name: 'Clone Station MAC',
    description: 'Scan clients, select a station, and clone its MAC.',
    steps: [
      { command: 'scanall', description: 'Scan all channels' },
      { command: 'list -c', description: 'List clients/stations' },
      {
        command: 'select -c {index}',
        description: 'Select station index',
        requiresInput: true,
        inputLabel: 'Station index',
        placeholder: '0'
      },
      {
        command: 'clonestamac -s {index}',
        description: 'Clone selected station MAC',
        requiresInput: true,
        inputLabel: 'Station index',
        placeholder: '0'
      }
    ]
  },
  {
    id: 'join-network',
    name: 'Join Network',
    description: 'Scan APs and join a network using AP index and password.',
    steps: [
      { command: 'scanap', description: 'Scan for access points' },
      { command: 'list -a', description: 'List available access points' },
      {
        command: 'join -a {index} -p {password}',
        description: 'Join selected AP',
        requiresInput: true,
        inputLabel: 'AP index',
        placeholder: '0',
        requiresSecondInput: true,
        secondInputLabel: 'Password',
        secondPlaceholder: 'network-password'
      }
    ]
  },
  {
    id: 'evil-portal-serial',
    name: 'Evil Portal (Serial)',
    description: 'Set portal HTML through serial payload and then start Evil Portal.',
    steps: [
      {
        command: 'evilportal -c sethtmlstr',
        description: 'Prepare Marauder to receive portal HTML payload',
        requiresSerialPayload: true,
        serialPayloadLabel: 'Portal HTML',
        serialPayloadPlaceholder: '<!doctype html>\n<html>\n  <body>Portal content</body>\n</html>',
        payloadDelayMs: 150
      },
      { command: 'evilportal -c start', description: 'Start Evil Portal with loaded HTML' }
    ]
  },
  {
    id: 'list-beacon-spam',
    name: 'List Beacon Spam',
    description: 'Creates a custom list of SSIDs and broadcasts beacon frames using this list.',
    steps: [
      {
        command: 'ssid -a -{type} {value}',
        description: 'Add SSIDs to the list',
        requiresInput: true,
        inputLabel: 'SSID Generation',
        placeholder: 'g 3 or n MySSID',
        help: 'Use "g NUMBER" for random or "n NAME" for specific SSID'
      },
      { command: 'list -s', description: 'Display generated SSIDs' },
      { command: 'attack -t beacon -l', description: 'Execute beacon list attack' }
    ]
  },
  {
    id: 'ap-clone-spam',
    name: 'AP Clone Spam',
    description: 'Clones nearby APs and broadcasts them with slightly modified names.',
    steps: [
      { command: 'scanap', description: 'Scan for access points' },
      { command: 'list -a', description: 'List available access points' },
      {
        command: 'select -a {targets}',
        description: 'Select target access points',
        requiresInput: true,
        inputLabel: 'Target AP indices (comma-separated)',
        placeholder: '0,1,2'
      },
      { command: 'list -a', description: 'Verify selected access points' },
      { command: 'attack -t beacon -a', description: 'Execute AP clone spam attack' }
    ]
  },
  {
    id: 'deauth-flood',
    name: 'Deauthentication Flood',
    description: 'Broadcasts deauthentication frames to all clients of selected APs.',
    steps: [
      { command: 'scanap', description: 'Scan for access points' },
      { command: 'list -a', description: 'List available access points' },
      {
        command: 'select -a {targets}',
        description: 'Select target access points',
        requiresInput: true,
        inputLabel: 'Target AP indices (comma-separated)',
        placeholder: '0,1'
      },
      { command: 'list -a', description: 'Verify selected access points' },
      { command: 'attack -t deauth', description: 'Execute deauthentication flood' }
    ]
  },
  {
    id: 'targeted-deauth',
    name: 'Targeted Deauthentication',
    description: 'Targets specific stations connected to selected APs.',
    steps: [
      { command: 'scanap', description: 'Scan for access points' },
      { command: 'list -a', description: 'List available access points' },
      {
        command: 'select -a {apTargets}',
        description: 'Select target access points',
        requiresInput: true,
        inputLabel: 'Target AP indices (comma-separated)',
        placeholder: '0,1'
      },
      { command: 'list -a', description: 'Verify selected access points' },
      { command: 'scanall', description: 'Scan for stations' },
      { command: 'list -c', description: 'List available stations' },
      {
        command: 'select -c {staTargets}',
        description: 'Select target stations',
        requiresInput: true,
        inputLabel: 'Target station indices (comma-separated)',
        placeholder: '0,12'
      },
      { command: 'list -c', description: 'Verify selected stations' },
      { command: 'attack -t deauth -c', description: 'Execute targeted deauthentication' }
    ]
  },
  {
    id: 'manual-deauth',
    name: 'Manual Deauthentication',
    description: 'Manually specified source and destination for deauth frames.',
    steps: [
      {
        command: 'attack -t deauth -s {source} -d {dest}',
        description: 'Execute manual deauthentication attack',
        requiresInput: true,
        inputLabel: 'Source MAC',
        placeholder: '00:00:00:00:00:00',
        requiresSecondInput: true,
        secondInputLabel: 'Destination MAC',
        secondPlaceholder: 'ff:ff:ff:ff:ff:ff'
      }
    ]
  },
  {
    id: 'signal-monitor',
    name: 'Signal Monitor',
    description: 'Monitor signal strength of selected access points.',
    steps: [
      { command: 'scanap', description: 'Scan for access points' },
      { command: 'list -a', description: 'List available access points' },
      {
        command: 'select -a {targets}',
        description: 'Select target access points',
        requiresInput: true,
        inputLabel: 'Target AP indices (comma-separated)',
        placeholder: '0,1'
      },
      { command: 'list -a', description: 'Verify selected access points' },
      { command: 'sigmon', description: 'Start signal monitoring' }
    ]
  },
  {
    id: 'network-recon',
    name: 'Network Recon (Full)',
    description: 'Scans for hosts and maps open ports on the local network.',
    steps: [
      { command: 'pingscan', description: 'Ping scan for active hosts' },
      { command: 'portscan', description: 'Port scan for open services' }
    ]
  },
  {
    id: 'mac-randomize',
    name: 'Stealth Mode (MAC Randomize)',
    description: 'Randomizes both AP and Station MAC addresses for stealth.',
    steps: [
      { command: 'randapmac', description: 'Randomize AP MAC' },
      { command: 'randstamac', description: 'Randomize Station MAC' },
      { command: 'info', description: 'Verify new identifiers' }
    ]
  },
  {
    id: 'karma-attack',
    name: 'Karma Attack',
    description: 'Automated setup of a Karma attack to attract searching clients.',
    steps: [
      { command: 'karma -p', description: 'Enable Karma mode' },
      { command: 'scanap', description: 'Start background scan' }
    ]
  },
  {
    id: 'nfc-social-write',
    name: 'NFC Social Link Write',
    description: 'Program an NFC tag with a social link (Instagram, LinkedIn, etc.)',
    steps: [
      {
        command: 'nfc -w uri https://{platform}.com/{handle}',
        description: 'Write social URI to tag',
        requiresInput: true,
        inputLabel: 'Platform (instagram/linkedin/github)',
        placeholder: 'instagram',
        requiresSecondInput: true,
        secondInputLabel: 'Handle/Username',
        secondPlaceholder: 'username'
      }
    ]
  },
  {
    id: 'gps-geofence',
    name: 'Anti-Theft Geofence (Lost Mode)',
    description: 'Arm a 20m radius geofence. Triggers emergency actions if moved.',
    steps: [
      { command: 'gpsdata', description: 'Ensure GPS lock' },
      { command: 'gps -g poi', description: 'Arm geofence at current location' }
    ]
  },
  {
    id: 'binary-storage-export',
    name: 'Binary SPIFFS Export',
    description: 'Download files using HEX-dump to prevent PCAP corruption.',
    steps: [
      { command: 'spiffs ls', description: 'List files' },
      {
        command: 'spiffs dump {filename}',
        description: 'Dump binary file as Hex',
        requiresInput: true,
        inputLabel: 'Full filename',
        placeholder: '/settings.json'
      }
    ]
  },
  {
    id: 'live-map-tracking',
    name: 'Start Live Map Tracking',
    description: 'Activates continuous GPS NMEA output to feed the real-time map dashboard.',
    steps: [
      { command: 'nmea', description: 'Start NMEA telemetry stream' }
    ]
  },
  {
    id: 'wifi-wardrive',
    name: 'WiFi GPS Wardriving',
    description: 'Scans for WiFi networks and logs them with GPS coordinates to a CSV file in Storage.',
    steps: [
      { command: 'wardrive', description: 'Start WiFi Wardriving' }
    ]
  },
  {
    id: 'nfc-wifi-phishing',
    name: 'NFC WiFi Phishing (Auto Portal)',
    description: 'Writes WiFi credentials to an NFC tag and immediately starts an Evil Portal with the same SSID.',
    steps: [
      {
        command: 'clearap -s',
        description: 'Clear existing SSID list'
      },
      {
        command: 'WIFI:{ssid}|{pass}|WPA2',
        description: 'Program NFC tag with WiFi credentials',
        requiresInput: true,
        inputLabel: 'Target SSID',
        placeholder: 'Free_WiFi',
        requiresSecondInput: true,
        secondInputLabel: 'WiFi Password',
        secondPlaceholder: 'password123'
      },
      {
        command: 'ssid -a -n "{ssid}"',
        description: 'Set Marauder SSID for Evil Portal'
      },
      {
        command: 'select -s all',
        description: 'Select all SSIDs for attack'
      },
      {
        command: 'evilportal -c start',
        description: 'Launch Evil Portal'
      }
    ]
  }
]

const openWorkflow = (workflow) => {
  console.log('Opening workflow:', workflow) // Debug log
  selectedWorkflow.value = workflow
}

const executeWorkflow = async (steps) => {
  console.log('Executing workflow steps:', steps) // Debug log
  for (const step of steps) {
    const command = typeof step === 'string' ? step : step.command
    if (command) {
      await serialConnection.sendCommand(command)
    }

    if (typeof step !== 'string' && step.serialPayload) {
      await new Promise(resolve => setTimeout(resolve, step.payloadDelayMs ?? 200))
      await serialConnection.sendRaw(step.serialPayload)
    }

    await new Promise(resolve => setTimeout(resolve, 500))
  }
  selectedWorkflow.value = null
}

const handleConnect = async () => {
  showSettings.value = false
  console.log('Attempting to connect...')
  try {
    await serialConnection.connect()
  } catch (error) {
    console.error('Connection error:', error)
  }
}

const handleDisconnect = async () => {
  console.log('Attempting to disconnect...')
  try {
    await serialConnection.disconnect()
  } catch (error) {
    console.error('Disconnection error:', error)
  }
}

const sendCommand = async (cmd) => {
  try {
    await serialConnection.sendCommand(cmd)
  } catch (error) {
    console.error('Command error:', error)
  }
}

const toggleDemoMode = () => {
  isDemoMode.value = !isDemoMode.value

  serialConnection.isDemoMode.value = isDemoMode.value
  if (isDemoMode.value) {
    // Initialize demo data
    serialConnection.terminalOutput.value = generateDemoTerminalOutput()
  } else {
    // Clear demo data
    clearInterval(demoUpdateInterval.value)
    serialConnection.terminalOutput.value = []
  }
}

// Cleanup on component unmount
onUnmounted(() => {
  if (demoUpdateInterval.value) {
    clearInterval(demoUpdateInterval.value)
  }
})
</script>

<style>
.workflow-dialog {
  z-index: 9999;
}
</style>
