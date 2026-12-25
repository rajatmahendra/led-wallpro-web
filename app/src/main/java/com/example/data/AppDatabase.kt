package com.example.data

import android.content.Context
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "saved_builds")
data class SavedBuildEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val buildName: String,
    val environment: String,
    val mountingType: String,
    val pitchId: String,
    val pitchLabel: String,
    val sizeSummary: String,
    val resolutionSummary: String,
    val cabinetSummary: String,
    val peakKw: Double,
    val smpsCount: Int,
    val metalRecommendation: String,
    val specSheetText: String,
    val createdAtMs: Long = System.currentTimeMillis(),
)

@Entity(tableName = "checklist_states")
data class ChecklistStateEntity(
    @PrimaryKey val itemId: String,
    val isChecked: Boolean,
    val updatedAtMs: Long = System.currentTimeMillis(),
)

@Dao
interface LedWallDao {
    @Query("SELECT * FROM saved_builds ORDER BY createdAtMs DESC")
    fun observeSavedBuilds(): Flow<List<SavedBuildEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertBuild(build: SavedBuildEntity)

    @Query("DELETE FROM saved_builds WHERE id = :id")
    suspend fun deleteBuild(id: Long)

    @Query("SELECT itemId FROM checklist_states WHERE isChecked = 1")
    fun observeCheckedIds(): Flow<List<String>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertChecklistState(state: ChecklistStateEntity)

    @Query("DELETE FROM checklist_states WHERE itemId LIKE :prefix")
    suspend fun clearChecklistPrefix(prefix: String)
}

@Database(
    entities = [SavedBuildEntity::class, ChecklistStateEntity::class],
    version = 1,
    exportSchema = false,
)
abstract class AppDatabase : RoomDatabase() {
    abstract fun ledWallDao(): LedWallDao

    companion object {
        @Volatile
        private var INSTANCE: AppDatabase? = null

        fun getInstance(context: Context): AppDatabase {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(
                    context.applicationContext,
                    AppDatabase::class.java,
                    "led_wallpro_offline.db",
                ).fallbackToDestructiveMigration(true)
                    .build()
                    .also { INSTANCE = it }
            }
        }
    }
}
