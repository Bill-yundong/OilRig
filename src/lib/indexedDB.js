const DB_NAME = 'OilRigMonitoring';
const DB_VERSION = 1;
const STORES = {
  fatigueLogs: 'fatigueLogs',
  sensorReadings: 'sensorReadings',
  events: 'events'
};

class DatabaseManager {
  constructor() {
    this.db = null;
    this.isInitialized = false;
  }

  async init() {
    if (this.isInitialized) return this.db;

    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => {
        reject(new Error('无法打开 IndexedDB 数据库'));
      };

      request.onsuccess = () => {
        this.db = request.result;
        this.isInitialized = true;
        resolve(this.db);
      };

      request.onupgradeneeded = (event) => {
        const db = event.target.result;

        if (!db.objectStoreNames.contains(STORES.fatigueLogs)) {
          const fatigueStore = db.createObjectStore(STORES.fatigueLogs, { 
            keyPath: 'id', 
            autoIncrement: true 
          });
          fatigueStore.createIndex('timestamp', 'timestamp', { unique: false });
          fatigueStore.createIndex('sensorId', 'sensorId', { unique: false });
          fatigueStore.createIndex('timestamp_sensorId', ['timestamp', 'sensorId'], { unique: false });
          fatigueStore.createIndex('severity', 'severity', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORES.sensorReadings)) {
          const sensorStore = db.createObjectStore(STORES.sensorReadings, { 
            keyPath: 'id', 
            autoIncrement: true 
          });
          sensorStore.createIndex('timestamp', 'timestamp', { unique: false });
          sensorStore.createIndex('sensorId', 'sensorId', { unique: false });
          sensorStore.createIndex('type', 'type', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORES.events)) {
          const eventsStore = db.createObjectStore(STORES.events, { 
            keyPath: 'id', 
            autoIncrement: true 
          });
          eventsStore.createIndex('timestamp', 'timestamp', { unique: false });
          eventsStore.createIndex('eventType', 'eventType', { unique: false });
          eventsStore.createIndex('acknowledged', 'acknowledged', { unique: false });
        }
      };
    });
  }

  async addFatigueLog(logData) {
    await this.init();
    
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([STORES.fatigueLogs], 'readwrite');
      const store = transaction.objectStore(STORES.fatigueLogs);
      
      const log = {
        ...logData,
        timestamp: logData.timestamp || Date.now(),
        createdAt: new Date().toISOString()
      };
      
      const request = store.add(log);
      
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async getFatigueLogs(options = {}) {
    await this.init();
    
    const {
      startTime,
      endTime,
      sensorId,
      severity,
      limit = 100,
      offset = 0,
      order = 'desc'
    } = options;

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([STORES.fatigueLogs], 'readonly');
      const store = transaction.objectStore(STORES.fatigueLogs);
      const index = store.index('timestamp');
      
      const logs = [];
      let skipCount = 0;
      
      const range = IDBKeyRange.bound(
        startTime || 0,
        endTime || Date.now(),
        false,
        false
      );
      
      const direction = order === 'desc' ? 'prev' : 'next';
      const request = index.openCursor(range, direction);

      request.onsuccess = (event) => {
        const cursor = event.target.result;
        
        if (cursor) {
          if (skipCount < offset) {
            skipCount++;
            cursor.continue();
            return;
          }
          
          if (logs.length < limit) {
            const log = cursor.value;
            
            if (sensorId && log.sensorId !== sensorId) {
              cursor.continue();
              return;
            }
            
            if (severity && log.severity !== severity) {
              cursor.continue();
              return;
            }
            
            logs.push(log);
            cursor.continue();
          } else {
            resolve(logs);
          }
        } else {
          resolve(logs);
        }
      };

      request.onerror = () => reject(request.error);
    });
  }

  async getFatigueStats(options = {}) {
    await this.init();
    
    const { startTime, endTime, sensorId } = options;

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([STORES.fatigueLogs], 'readonly');
      const store = transaction.objectStore(STORES.fatigueLogs);
      const index = store.index('timestamp');
      
      const stats = {
        total: 0,
        normal: 0,
        warning: 0,
        critical: 0,
        maxStress: 0,
        avgStress: 0,
        sumStress: 0,
        sensorCounts: {}
      };
      
      const range = IDBKeyRange.bound(
        startTime || 0,
        endTime || Date.now(),
        false,
        false
      );
      
      const request = index.openCursor(range);

      request.onsuccess = (event) => {
        const cursor = event.target.result;
        
        if (cursor) {
          const log = cursor.value;
          
          if (sensorId && log.sensorId !== sensorId) {
            cursor.continue();
            return;
          }
          
          stats.total++;
          stats.sumStress += log.stressLevel || 0;
          
          if (log.stressLevel > stats.maxStress) {
            stats.maxStress = log.stressLevel;
          }
          
          switch (log.severity) {
            case 'normal': stats.normal++; break;
            case 'warning': stats.warning++; break;
            case 'critical': stats.critical++; break;
          }
          
          if (log.sensorId) {
            stats.sensorCounts[log.sensorId] = (stats.sensorCounts[log.sensorId] || 0) + 1;
          }
          
          cursor.continue();
        } else {
          stats.avgStress = stats.total > 0 ? stats.sumStress / stats.total : 0;
          resolve(stats);
        }
      };

      request.onerror = () => reject(request.error);
    });
  }

  async addSensorReading(readingData) {
    await this.init();
    
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([STORES.sensorReadings], 'readwrite');
      const store = transaction.objectStore(STORES.sensorReadings);
      
      const reading = {
        ...readingData,
        timestamp: readingData.timestamp || Date.now(),
        createdAt: new Date().toISOString()
      };
      
      const request = store.add(reading);
      
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async getSensorReadings(options = {}) {
    await this.init();
    
    const {
      startTime,
      endTime,
      sensorId,
      type,
      limit = 500
    } = options;

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([STORES.sensorReadings], 'readonly');
      const store = transaction.objectStore(STORES.sensorReadings);
      const index = store.index('timestamp');
      
      const readings = [];
      
      const range = IDBKeyRange.bound(
        startTime || 0,
        endTime || Date.now(),
        false,
        false
      );
      
      const request = index.openCursor(range, 'prev');

      request.onsuccess = (event) => {
        const cursor = event.target.result;
        
        if (cursor && readings.length < limit) {
          const reading = cursor.value;
          
          if (sensorId && reading.sensorId !== sensorId) {
            cursor.continue();
            return;
          }
          
          if (type && reading.type !== type) {
            cursor.continue();
            return;
          }
          
          readings.push(reading);
          cursor.continue();
        } else {
          resolve(readings.reverse());
        }
      };

      request.onerror = () => reject(request.error);
    });
  }

  async addEvent(eventData) {
    await this.init();
    
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([STORES.events], 'readwrite');
      const store = transaction.objectStore(STORES.events);
      
      const event = {
        ...eventData,
        timestamp: eventData.timestamp || Date.now(),
        acknowledged: false,
        createdAt: new Date().toISOString()
      };
      
      const request = store.add(event);
      
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async acknowledgeEvent(eventId) {
    await this.init();
    
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([STORES.events], 'readwrite');
      const store = transaction.objectStore(STORES.events);
      
      const request = store.get(eventId);
      
      request.onsuccess = () => {
        const event = request.result;
        if (event) {
          event.acknowledged = true;
          event.acknowledgedAt = Date.now();
          const updateRequest = store.put(event);
          updateRequest.onsuccess = () => resolve(event);
          updateRequest.onerror = () => reject(updateRequest.error);
        } else {
          reject(new Error('事件不存在'));
        }
      };
      
      request.onerror = () => reject(request.error);
    });
  }

  async getEvents(options = {}) {
    await this.init();
    
    const {
      startTime,
      endTime,
      eventType,
      acknowledged,
      limit = 100
    } = options;

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction([STORES.events], 'readonly');
      const store = transaction.objectStore(STORES.events);
      const index = store.index('timestamp');
      
      const events = [];
      
      const range = IDBKeyRange.bound(
        startTime || 0,
        endTime || Date.now(),
        false,
        false
      );
      
      const request = index.openCursor(range, 'prev');

      request.onsuccess = (event) => {
        const cursor = event.target.result;
        
        if (cursor && events.length < limit) {
          const eventData = cursor.value;
          
          if (eventType && eventData.eventType !== eventType) {
            cursor.continue();
            return;
          }
          
          if (typeof acknowledged !== 'undefined' && eventData.acknowledged !== acknowledged) {
            cursor.continue();
            return;
          }
          
          events.push(eventData);
          cursor.continue();
        } else {
          resolve(events);
        }
      };

      request.onerror = () => reject(request.error);
    });
  }

  async clearOldData(olderThanDays = 30) {
    await this.init();
    
    const cutoffTime = Date.now() - (olderThanDays * 24 * 60 * 60 * 1000);
    
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(
        [STORES.fatigueLogs, STORES.sensorReadings, STORES.events],
        'readwrite'
      );
      
      let completed = 0;
      const totalStores = 3;
      
      const checkComplete = () => {
        completed++;
        if (completed >= totalStores) {
          resolve();
        }
      };

      // 清理疲劳日志
      const fatigueStore = transaction.objectStore(STORES.fatigueLogs);
      const fatigueIndex = fatigueStore.index('timestamp');
      const fatigueRange = IDBKeyRange.upperBound(cutoffTime);
      const fatigueRequest = fatigueIndex.openCursor(fatigueRange);
      
      fatigueRequest.onsuccess = (event) => {
        const cursor = event.target.result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        } else {
          checkComplete();
        }
      };

      // 清理传感器读数
      const sensorStore = transaction.objectStore(STORES.sensorReadings);
      const sensorIndex = sensorStore.index('timestamp');
      const sensorRange = IDBKeyRange.upperBound(cutoffTime);
      const sensorRequest = sensorIndex.openCursor(sensorRange);
      
      sensorRequest.onsuccess = (event) => {
        const cursor = event.target.result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        } else {
          checkComplete();
        }
      };

      // 清理事件
      const eventsStore = transaction.objectStore(STORES.events);
      const eventsIndex = eventsStore.index('timestamp');
      const eventsRange = IDBKeyRange.upperBound(cutoffTime);
      const eventsRequest = eventsIndex.openCursor(eventsRange);
      
      eventsRequest.onsuccess = (event) => {
        const cursor = event.target.result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        } else {
          checkComplete();
        }
      };

      transaction.onerror = () => reject(transaction.error);
    });
  }

  async getDatabaseStats() {
    await this.init();
    
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(
        [STORES.fatigueLogs, STORES.sensorReadings, STORES.events],
        'readonly'
      );
      
      const stats = {
        fatigueLogs: 0,
        sensorReadings: 0,
        events: 0,
        unacknowledgedEvents: 0
      };
      
      let completed = 0;
      const totalStores = 3;
      
      const checkComplete = () => {
        completed++;
        if (completed >= totalStores) {
          resolve(stats);
        }
      };

      // 统计疲劳日志
      const fatigueStore = transaction.objectStore(STORES.fatigueLogs);
      const fatigueCount = fatigueStore.count();
      fatigueCount.onsuccess = () => {
        stats.fatigueLogs = fatigueCount.result;
        checkComplete();
      };

      // 统计传感器读数
      const sensorStore = transaction.objectStore(STORES.sensorReadings);
      const sensorCount = sensorStore.count();
      sensorCount.onsuccess = () => {
        stats.sensorReadings = sensorCount.result;
        checkComplete();
      };

      // 统计事件
      const eventsStore = transaction.objectStore(STORES.events);
      const eventsCount = eventsStore.count();
      eventsCount.onsuccess = () => {
        stats.events = eventsCount.result;
        
        // 统计未确认事件
        const ackIndex = eventsStore.index('acknowledged');
        const unackCount = ackIndex.count(IDBKeyRange.only(false));
        unackCount.onsuccess = () => {
          stats.unacknowledgedEvents = unackCount.result;
          checkComplete();
        };
      };

      transaction.onerror = () => reject(transaction.error);
    });
  }

  async exportToJSON(options = {}) {
    await this.init();
    
    const { startTime, endTime } = options;
    
    const [fatigueLogs, sensorReadings, events] = await Promise.all([
      this.getFatigueLogs({ startTime, endTime, limit: Infinity }),
      this.getSensorReadings({ startTime, endTime, limit: Infinity }),
      this.getEvents({ startTime, endTime, limit: Infinity })
    ]);
    
    return {
      exportTime: new Date().toISOString(),
      timeRange: {
        start: startTime ? new Date(startTime).toISOString() : null,
        end: endTime ? new Date(endTime).toISOString() : null
      },
      fatigueLogs,
      sensorReadings,
      events
    };
  }
}

export const dbManager = new DatabaseManager();
export default dbManager;
